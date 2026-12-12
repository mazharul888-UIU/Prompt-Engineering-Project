import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/../auth";
import { prisma } from "@/lib/prisma";
import { clientAddress, consumeRateLimit, retryAfterSeconds } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const ipLimit = await consumeRateLimit("chat-api-ip", clientAddress(request.headers));
  if (!ipLimit.success) return NextResponse.json({ error: "Too many chat requests." }, { status: 429, headers: { "Retry-After": String(retryAfterSeconds(ipLimit)), "Cache-Control": "private, no-store" } });
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ count: 0 }, { headers: { "Cache-Control": "private, no-store" } });
  const userLimit = await consumeRateLimit("chat-api-user", session.user.id);
  if (!userLimit.success) return NextResponse.json({ error: "Too many chat requests." }, { status: 429, headers: { "Retry-After": String(retryAfterSeconds(userLimit)), "Cache-Control": "private, no-store" } });
  const [unread] = await prisma.$queryRaw<Array<{ count: bigint }>>`
    SELECT COUNT(*) AS "count"
    FROM "Message" AS m
    INNER JOIN "ConversationParticipant" AS p ON p."conversationId" = m."conversationId"
    WHERE p."userId" = ${session.user.id}
      AND m."senderId" <> ${session.user.id}
      AND (p."lastReadAt" IS NULL OR m."createdAt" > p."lastReadAt")
  `;
  return NextResponse.json({ count: Number(unread?.count ?? 0) }, { headers: { "Cache-Control": "private, no-store" } });
}
