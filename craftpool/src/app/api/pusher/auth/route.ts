import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/../auth";
import { prisma } from "@/lib/prisma";
import { getPusher } from "@/lib/pusher";
import { clientAddress, consumeRateLimit, retryAfterSeconds } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const ipLimit = await consumeRateLimit("chat-api-ip", clientAddress(request.headers));
  if (!ipLimit.success) return NextResponse.json({ error: "Too many chat requests." }, { status: 429, headers: { "Retry-After": String(retryAfterSeconds(ipLimit)) } });
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const userLimit = await consumeRateLimit("chat-api-user", session.user.id);
  if (!userLimit.success) return NextResponse.json({ error: "Too many chat requests." }, { status: 429, headers: { "Retry-After": String(retryAfterSeconds(userLimit)) } });
  let form: FormData;
  try { form = await request.formData(); } catch { return NextResponse.json({ error: "Invalid channel request." }, { status: 400 }); }
  const parsed = z.object({ socket_id: z.string().max(32).regex(/^\d+\.\d+$/), channel_name: z.string().max(100).regex(/^private-conversation-[a-z0-9]+$/) }).safeParse(Object.fromEntries(form.entries()));
  if (!parsed.success) return NextResponse.json({ error: "Invalid channel request." }, { status: 400 });
  const conversationId = parsed.data.channel_name.slice("private-conversation-".length);
  const validId = z.cuid().safeParse(conversationId);
  if (!validId.success) return NextResponse.json({ error: "Invalid conversation." }, { status: 400 });
  const participant = await prisma.conversationParticipant.findUnique({ where: { conversationId_userId: { conversationId, userId: session.user.id } }, select: { id: true } });
  if (!participant) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  try {
    return NextResponse.json(getPusher().authorizeChannel(parsed.data.socket_id, parsed.data.channel_name));
  } catch {
    return NextResponse.json({ error: "Pusher is not configured." }, { status: 503 });
  }
}
