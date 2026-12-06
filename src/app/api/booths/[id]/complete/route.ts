import { NextResponse } from "next/server";
import {
  CompletePartnerBSchema,
  SessionIdSchema,
  checkRateLimit,
  decodeAndValidateDataUrl,
  extractClientIp,
} from "@/lib/security";
import {
  type DecodedFrameUpload,
  completeBoothWithPartnerB,
  toPublicBoothView,
} from "@/lib/store";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const parsedId = SessionIdSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json({ error: "Invalid booth link" }, { status: 400 });
  }

  const ip = extractClientIp(request);
  const rate = checkRateLimit(`complete:${ip}`, 20, 60 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many completion requests. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = CompletePartnerBSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const decodedFrames: DecodedFrameUpload[] = [];
  for (let i = 0; i < parsed.data.frames.length; i++) {
    const item = parsed.data.frames[i];
    const verified = decodeAndValidateDataUrl(item.dataUrl);
    if (!verified) {
      return NextResponse.json(
        { error: `Frame ${i + 1} failed image signature or size verification` },
        { status: 400 },
      );
    }
    decodedFrames.push({
      buffer: verified.buffer,
      mime: verified.mime,
      avgLuminance: item.avgLuminance,
    });
  }

  const result = await completeBoothWithPartnerB({
    sessionId: parsedId.data,
    cityB: parsed.data.cityB,
    latB: parsed.data.latB,
    lngB: parsed.data.lngB,
    frames: decodedFrames,
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, expiredReason: result.expiredReason },
      { status: result.code },
    );
  }

  console.info(
    JSON.stringify({
      event: "booth_completed",
      sessionId: result.record.id,
      distanceKm: result.record.distanceKm ?? null,
      storageExpiresAt: result.record.expiresAt,
      status: 200,
    }),
  );

  return NextResponse.json(
    { booth: toPublicBoothView(result.record) },
    { status: 200 },
  );
}
