import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { closeExpiredGroupDeals } from "@/lib/close-group-deals";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization") ?? "";
  const expected = secret ? `Bearer ${secret}` : "";
  const providedBuffer = Buffer.from(authorization);
  const expectedBuffer = Buffer.from(expected);
  if (!secret || providedBuffer.length !== expectedBuffer.length || !timingSafeEqual(providedBuffer, expectedBuffer)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  try {
    const result = await closeExpiredGroupDeals();
    if (result.completed) revalidateTag("group-deals");
    return NextResponse.json(result, { status: result.failed ? 500 : 200 });
  } catch {
    return NextResponse.json({ error: "Could not close expired deals." }, { status: 500 });
  }
}
