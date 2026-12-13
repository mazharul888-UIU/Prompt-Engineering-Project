import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/../auth";
import { prisma } from "@/lib/prisma";
import { ChatWindow, type ChatMessage } from "@/components/chat/chat-window";
import { SiteNav } from "@/components/store/site-nav";
import { SiteFooter } from "@/components/store/site-footer";

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/inbox");
  const { id } = await params;
  const parsed = z.cuid().safeParse(id);
  if (!parsed.success) notFound();
  const membership = await prisma.conversationParticipant.findUnique({
    where: { conversationId_userId: { conversationId: parsed.data, userId: session.user.id } },
    select: { id: true, conversation: { select: {
      id: true, key: true,
      product: { select: { title: true, slug: true } },
      order: { select: { id: true } },
      participants: { where: { userId: { not: session.user.id } }, select: { user: { select: { name: true, sellerProfile: { select: { shopName: true } } } } } },
      messages: { orderBy: { createdAt: "desc" }, take: 50, select: { id: true, conversationId: true, senderId: true, body: true, createdAt: true, sender: { select: { name: true, avatarUrl: true } } } },
    } } },
  });
  if (!membership) notFound();
  await prisma.conversationParticipant.update({ where: { id: membership.id }, data: { lastReadAt: new Date() } });
  const conversation = membership.conversation;
  const other = conversation.participants[0]?.user;
  const messages = [...conversation.messages].reverse().map((message) => ({ ...message, createdAt: message.createdAt.toISOString() })) as ChatMessage[];

  return <><SiteNav /><main className="store-wrap chat-page">
    <Link href="/inbox" className="orders-back">← Inbox</Link>
    <section className="chat-card"><header className="chat-header"><span className="inbox-avatar">{(other?.sellerProfile?.shopName ?? other?.name ?? "C").slice(0, 1).toUpperCase()}</span><div><p className="store-eyebrow">{conversation.product ? "PRODUCT CONVERSATION" : conversation.order ? "ORDER CONVERSATION" : conversation.key.startsWith("support:") ? "CRAFTPOOL SUPPORT" : "DIRECT MESSAGE"}</p><h1>{other?.sellerProfile?.shopName ?? other?.name ?? "CraftPool support"}</h1>{conversation.product && <Link href={`/products/${conversation.product.slug}`}>{conversation.product.title}</Link>}</div></header>
      <ChatWindow conversationId={conversation.id} currentUserId={session.user.id} initialMessages={messages} />
    </section>
  </main><SiteFooter /></>;
}
