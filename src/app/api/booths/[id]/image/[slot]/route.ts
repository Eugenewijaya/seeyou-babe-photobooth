import { NextResponse } from "next/server";
import { SessionIdSchema, SlotNameSchema, verifyImageAccess } from "@/lib/security";
import { readBoothFrameBinary } from "@/lib/store";

type RouteContext = { params: Promise<{ id: string; slot: string }> };

export async function GET(request: Request, context: RouteContext) {
  const { id, slot } = await context.params;
  const parsedId = SessionIdSchema.safeParse(id);
  const parsedSlot = SlotNameSchema.safeParse(slot);
  if (!parsedId.success || !parsedSlot.success) {
    return NextResponse.json({ error: "Invalid image request" }, { status: 400 });
  }

  const url = new URL(request.url);
  const exp = url.searchParams.get("exp");
  const sig = url.searchParams.get("sig");

  if (!verifyImageAccess(parsedId.data, parsedSlot.data, exp, sig)) {
    return NextResponse.json({ error: "Signed image token invalid or expired" }, { status: 403 });
  }

  const asset = await readBoothFrameBinary(parsedId.data, parsedSlot.data);
  if (!asset) {
    return NextResponse.json({ error: "Image not found" }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(asset.buffer), {
    status: 200,
    headers: {
      "Content-Type": asset.mime,
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
