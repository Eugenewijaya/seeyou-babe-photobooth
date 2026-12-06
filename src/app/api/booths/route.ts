import { NextResponse } from "next/server";
import {
  CreateBoothSchema,
  checkRateLimit,
  decodeAndValidateDataUrl,
  extractClientIp,
} from "@/lib/security";
import { type DecodedFrameUpload, createBoothSession, toPublicBoothView } from "@/lib/store";

export async function POST(request: Request) {
  const ip = extractClientIp(request);
  const rate = checkRateLimit(`create:${ip}`, 15, 60 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many booths created recently. Please try again shortly." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSec) },
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = CreateBoothSchema.safeParse(body);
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
        { error: `Frame ${i + 1} failed image signature or size verification (max 600 KB)` },
        { status: 400 },
      );
    }
    decodedFrames.push({
      buffer: verified.buffer,
      mime: verified.mime,
      avgLuminance: item.avgLuminance,
    });
  }

  const { record, ownerSecret } = await createBoothSession({
    trackId: parsed.data.trackId,
    stripTheme: parsed.data.stripTheme,
    cityA: parsed.data.cityA,
    latA: parsed.data.latA,
    lngA: parsed.data.lngA,
    frames: decodedFrames,
  });

  console.info(
    JSON.stringify({
      event: "booth_created",
      sessionId: record.id,
      trackId: record.trackId,
      inviteExpiresAt: record.expiresAt,
      status: 201,
    }),
  );

  return NextResponse.json(
    {
      id: record.id,
      ownerSecret,
      booth: toPublicBoothView(record),
    },
    { status: 201 },
  );
}
