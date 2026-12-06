import { NextResponse } from "next/server";
import {
  RetakePartnerASchema,
  SessionIdSchema,
  checkRateLimit,
  decodeAndValidateDataUrl,
  extractClientIp,
  verifyOwnerSecret,
} from "@/lib/security";
import {
  type DecodedFrameUpload,
  deleteBoothSession,
  getBoothRecord,
  toPublicBoothView,
  updatePartnerAFrames,
} from "@/lib/store";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const parsedId = SessionIdSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json({ error: "Invalid booth link" }, { status: 400 });
  }

  const ip = extractClientIp(request);
  const rate = checkRateLimit(`read:${ip}`, 120, 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const record = await getBoothRecord(parsedId.data);
  if (!record) {
    return NextResponse.json(
      { error: "Sesi photobooth tidak ditemukan atau sudah dihapus." },
      { status: 404 },
    );
  }
  if (record.status === "EXPIRED" || record.status === "DELETED") {
    const message =
      record.expiredReason === "INVITE_24H_EXPIRED"
        ? "Link undangan ini sudah kedaluwarsa setelah 24 jam dan otomatis dihapus. Silakan buat sesi baru ya!"
        : "Masa simpan foto 7 hari sudah berakhir dan seluruh foto telah dihapus permanen secara otomatis.";
    return NextResponse.json(
      { error: message, expiredReason: record.expiredReason ?? "EXPIRED" },
      { status: 410 },
    );
  }

  return NextResponse.json(
    { booth: toPublicBoothView(record) },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const parsedId = SessionIdSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json({ error: "Invalid booth link" }, { status: 400 });
  }

  const record = await getBoothRecord(parsedId.data);
  if (!record) {
    return NextResponse.json({ error: "Photobooth session not found" }, { status: 404 });
  }
  if (record.status === "EXPIRED" || record.status === "DELETED") {
    return NextResponse.json(
      { error: "Link sesi 24 jam sudah kedaluwarsa. Buat sesi baru." },
      { status: 410 },
    );
  }
  if (record.status !== "WAITING_PARTNER") {
    return NextResponse.json(
      { error: "Cannot edit frames after partner has completed the strip" },
      { status: 409 },
    );
  }

  const ownerSecret = request.headers.get("x-owner-secret");
  if (!verifyOwnerSecret(ownerSecret, record.ownerSecretHash)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = RetakePartnerASchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid retake payload" }, { status: 400 });
  }

  const decodedFrames: DecodedFrameUpload[] = [];
  for (let i = 0; i < parsed.data.frames.length; i++) {
    const item = parsed.data.frames[i];
    const verified = decodeAndValidateDataUrl(item.dataUrl);
    if (!verified) {
      return NextResponse.json({ error: `Frame ${i + 1} failed verification` }, { status: 400 });
    }
    decodedFrames.push({
      buffer: verified.buffer,
      mime: verified.mime,
      avgLuminance: item.avgLuminance,
    });
  }

  const updated = await updatePartnerAFrames(
    record.id,
    decodedFrames,
    parsed.data.cityA,
    parsed.data.latA,
    parsed.data.lngA,
  );
  if (!updated) {
    return NextResponse.json({ error: "Unable to update booth" }, { status: 409 });
  }

  return NextResponse.json({ booth: toPublicBoothView(updated) }, { status: 200 });
}

export async function DELETE(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const parsedId = SessionIdSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json({ error: "Invalid booth link" }, { status: 400 });
  }

  const record = await getBoothRecord(parsedId.data);
  if (!record || record.status === "EXPIRED" || record.status === "DELETED") {
    return NextResponse.json({ error: "Booth session not found" }, { status: 404 });
  }

  const ownerSecret = request.headers.get("x-owner-secret");
  if (!verifyOwnerSecret(ownerSecret, record.ownerSecretHash)) {
    return NextResponse.json(
      { error: "Only the session creator can permanently delete this booth" },
      { status: 403 },
    );
  }

  await deleteBoothSession(record.id);
  return NextResponse.json({ deleted: true }, { status: 200 });
}
