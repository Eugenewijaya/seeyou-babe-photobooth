import { NextResponse } from "next/server";
import { isBlobStorageEnabled } from "@/lib/store";

export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      service: "seeyou-babe-photobooth",
      credit: "@epidoey",
      storage: isBlobStorageEnabled() ? "vercel-private-blob" : "local-fs",
      timestamp: new Date().toISOString(),
    },
    { status: 200 },
  );
}
