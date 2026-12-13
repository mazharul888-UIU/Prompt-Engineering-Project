"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { headers } from "next/headers";
import { auth } from "@/../auth";
import { prisma } from "@/lib/prisma";
import { getPusher } from "@/lib/pusher";
import { clientAddress, consumeRateLimit } from "@/lib/rate-limit";

const idSchema = z.cuid();

async function chatStartLimited(userId: string) {
  const ip = clientAddress(await headers());
  const [ipLimit, userLimit] = await Promise.all([
    consumeRateLimit("chat-start-ip", ip),
    consumeRateLimit("chat-start-user", userId),
  ]);
  return !ipLimit.success || !userLimit.success;
}

async function messageLimited(userId: string) {
  const ip = clientAddress(await headers());
  const [ipLimit, userLimit] = await Promise.all([
    consumeRateLimit("chat-message-ip", ip),
    consumeRateLimit("chat-message-user", userId),
  ]);
  return !ipLimit.success || !userLimit.success;
}

async function createConversation(userIds: string[], key: string, context: { productId?: string; orderId?: string }) {
  const uniqueIds = [...new Set(userIds)].sort();
  return prisma.conversation.upsert({
    where: { key },
    update: { participants: { createMany: { data: uniqueIds.map((userId) => ({ userId, lastReadAt: new Date() })), skipDuplicates: true } } },
    create: {
      key,
      ...(context.productId ? { product: { connect: { id: context.productId } } } : {}),
      ...(context.orderId ? { order: { connect: { id: context.orderId } } } : {}),
      participants: { create: uniqueIds.map((userId) => ({ user: { connect: { id: userId } }, lastReadAt: new Date() })) },
    },
    select: { id: true },
  });
}

export async function startProductConversationAction(formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  if (await chatStartLimited(session.user.id)) redirect("/inbox?limited=1");
  const parsed = z.object({ productId: idSchema }).safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) redirect("/inbox");
  const product = await prisma.product.findFirst({ where: { id: parsed.data.productId, isActive: true }, select: { id: true, seller: { select: { id: true, userId: true } } } });
  if (!product || product.seller.userId === session.user.id) redirect("/inbox");
  const pair = [session.user.id, product.seller.userId].sort().join(":");
  const conversation = await createConversation([session.user.id, product.seller.userId], `product:${product.id}:${pair}`, { productId: product.id });
  redirect(`/inbox/${conversation.id}`);
}

export async function startOrderConversationAction(formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  if (await chatStartLimited(session.user.id)) redirect("/inbox?limited=1");
  const parsed = z.object({ orderId: idSchema, productId: idSchema }).safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) redirect("/account/orders");
  const order = await prisma.order.findFirst({
    where: { id: parsed.data.orderId, OR: [{ userId: session.user.id }, { items: { some: { productId: parsed.data.productId, product: { seller: { userId: session.user.id } } } } }] },
    select: { id: true, userId: true, items: { where: { productId: parsed.data.productId }, select: { product: { select: { id: true, seller: { select: { userId: true } } } } } } },
  });
  const product = order?.items[0]?.product;
  if (!order || !product) redirect("/account/orders");
  const otherId = session.user.id === order.userId ? product.seller.userId : order.userId;
  if (otherId === session.user.id) redirect(`/account/orders/${order.id}`);
  const pair = [session.user.id, otherId].sort().join(":");
  const conversation = await createConversation([session.user.id, otherId], `order:${order.id}:${product.id}:${pair}`, { orderId: order.id, productId: product.id });
  redirect(`/inbox/${conversation.id}`);
}

export async function startSupportConversationAction(): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  if (await chatStartLimited(session.user.id)) redirect("/inbox?limited=1");
  const admin = await prisma.user.findFirst({ where: { role: "ADMIN", id: { not: session.user.id } }, select: { id: true } });
  if (!admin) redirect("/inbox?support=unavailable");
  const pair = [session.user.id, admin.id].sort().join(":");
  const conversation = await createConversation([session.user.id, admin.id], `support:${pair}`, {});
  redirect(`/inbox/${conversation.id}`);
}

export async function startAdminDirectConversationAction(formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "ADMIN") redirect("/login");
  if (await chatStartLimited(session.user.id)) redirect("/admin?chat=limited");
  const parsed = z.object({ userId: idSchema }).safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success || parsed.data.userId === session.user.id) redirect("/admin");
  const user = await prisma.user.findFirst({ where: { id: parsed.data.userId, role: { in: ["CUSTOMER", "SELLER"] } }, select: { id: true } });
  if (!user) redirect("/admin");
  const pair = [session.user.id, user.id].sort().join(":");
  const conversation = await createConversation([session.user.id, user.id], `admin:${pair}`, {});
  redirect(`/inbox/${conversation.id}`);
}

export async function sendMessageAction(conversationId: string, body: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in to send messages." };
  if (await messageLimited(session.user.id)) return { error: "You’re sending messages too quickly. Try again shortly." };
  const parsed = z.object({ conversationId: idSchema, body: z.string().trim().min(1).max(2000) }).safeParse({ conversationId, body });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Message is too long." };
  const participant = await prisma.conversationParticipant.findUnique({ where: { conversationId_userId: { conversationId: parsed.data.conversationId, userId: session.user.id } }, select: { id: true } });
  if (!participant) return { error: "You are not part of this conversation." };
  const message = await prisma.$transaction(async (tx) => {
    const saved = await tx.message.create({ data: { conversationId: parsed.data.conversationId, senderId: session.user.id, body: parsed.data.body }, select: { id: true, conversationId: true, senderId: true, body: true, createdAt: true, sender: { select: { name: true, avatarUrl: true } } } });
    await tx.conversation.update({ where: { id: parsed.data.conversationId }, data: { updatedAt: saved.createdAt } });
    return saved;
  });
  const serialized = { ...message, createdAt: message.createdAt.toISOString() };
  try { await getPusher().trigger(`private-conversation-${parsed.data.conversationId}`, "new-message", serialized); }
  catch { /* Persisted messages remain available on the next inbox refresh. */ }
  revalidatePath("/inbox");
  return { message: serialized };
}

export async function markConversationReadAction(conversationId: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in required." };
  if (!(await consumeRateLimit("chat-read-user", session.user.id)).success) return { error: "Please slow down and try again." };
  const parsed = idSchema.safeParse(conversationId);
  if (!parsed.success) return { error: "Invalid conversation." };
  const result = await prisma.conversationParticipant.updateMany({ where: { conversationId: parsed.data, userId: session.user.id }, data: { lastReadAt: new Date() } });
  if (!result.count) return { error: "Conversation not found." };
  revalidatePath("/inbox");
  return { success: true };
}
