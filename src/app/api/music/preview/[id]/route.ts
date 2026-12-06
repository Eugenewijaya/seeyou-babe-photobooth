import { NextRequest, NextResponse } from "next/server";

const DEEZER_ID_PATTERN = /^\d{1,15}$/;

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!DEEZER_ID_PATTERN.test(id)) {
    return NextResponse.json({ error: "Invalid track id" }, { status: 400 });
  }

  try {
    const metaController = new AbortController();
    const metaTimeout = setTimeout(() => metaController.abort(), 4000);
    const metaRes = await fetch(`https://api.deezer.com/track/${id}`, {
      signal: metaController.signal,
      cache: "no-store",
    });
    clearTimeout(metaTimeout);

    if (!metaRes.ok) {
      return NextResponse.json({ error: "Track not found" }, { status: 404 });
    }

    const meta = (await metaRes.json()) as { preview?: string };
    if (!meta.preview) {
      return NextResponse.json({ error: "Preview unavailable" }, { status: 404 });
    }

    // Strict SSRF allowlist: only stream from official Deezer preview CDN
    const previewUrl = new URL(meta.preview);
    if (previewUrl.protocol !== "https:" || !previewUrl.hostname.endsWith(".dzcdn.net")) {
      return NextResponse.json({ error: "Untrusted preview host" }, { status: 403 });
    }

    const audioController = new AbortController();
    const audioTimeout = setTimeout(() => audioController.abort(), 8000);
    const audioRes = await fetch(previewUrl.toString(), {
      signal: audioController.signal,
    });
    clearTimeout(audioTimeout);

    if (!audioRes.ok || !audioRes.body) {
      return NextResponse.json({ error: "Audio stream failed" }, { status: 502 });
    }

    const buf = await audioRes.arrayBuffer();
    return new NextResponse(buf, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Content-Length": String(buf.byteLength),
        "Cache-Control": "public, max-age=3600, s-maxage=3600",
        "Accept-Ranges": "bytes",
      },
    });
  } catch {
    return NextResponse.json({ error: "Preview stream timeout" }, { status: 504 });
  }
}
