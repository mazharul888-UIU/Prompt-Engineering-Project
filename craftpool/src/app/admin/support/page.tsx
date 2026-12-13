import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/../auth";
import { prisma } from "@/lib/prisma";
import { SiteNav } from "@/components/store/site-nav";
import { SiteFooter } from "@/components/store/site-footer";

const PAGE_SIZE = 10;
const pageSchema = z.string().regex(/^\d{1,6}$/).catch("1").default("1");

export default async function AdminSupportPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") redirect("/account");
  const params = await searchParams;
  const requestedPage = Math.max(1, Number(pageSchema.parse(params.page)));
  const where = { userId: session.user.id, conversation: { key: { startsWith: "support:" } } };
  const total = await prisma.conversationParticipant.count({ where });
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);
  const conversations = await prisma.conversationParticipant.findMany({
    where,
    orderBy: { conversation: { updatedAt: "desc" } },
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    select: { conversationId: true, lastReadAt: true, conversation: { select: {
      id: true, updatedAt: true,
      participants: { where: { userId: { not: session.user.id } }, select: { user: { select: { name: true, email: true, role: true } } } },
      messages: { orderBy: { createdAt: "desc" }, take: 1, select: { senderId: true, body: true } },
    } } },
  });
  const unreadRows = await prisma.$queryRaw<Array<{ conversationId: string; count: number }>>`
    SELECT p."conversationId", COUNT(m."id")::int AS "count"
    FROM "ConversationParticipant" AS p
    INNER JOIN "Conversation" AS c ON c."id" = p."conversationId"
    LEFT JOIN "Message" AS m ON m."conversationId" = p."conversationId"
      AND m."senderId" <> p."userId"
      AND (p."lastReadAt" IS NULL OR m."createdAt" > p."lastReadAt")
    WHERE p."userId" = ${session.user.id} AND c."key" LIKE 'support:%'
    GROUP BY p."conversationId"
  `;
  const unread = new Map(unreadRows.map((row) => [row.conversationId, row.count]));

  return <><SiteNav /><main className="store-wrap inbox-page admin-support-page">
    <Link href="/admin" className="orders-back">← Admin dashboard</Link>
    <header className="inbox-heading"><div><p className="store-eyebrow">CUSTOMER CARE</p><h1>Support inbox</h1><p>Reply to buyer and seller support requests.</p></div><span>{total} {total === 1 ? "conversation" : "conversations"}</span></header>
    {!conversations.length ? <section className="inbox-empty"><h2>No support requests yet.</h2><p>When a buyer or seller contacts support, their conversation will appear here.</p></section> : <div className="inbox-list">{conversations.map((membership) => {
      const conversation = membership.conversation;
      const sender = conversation.participants[0]?.user;
      const lastMessage = conversation.messages[0];
      const unreadCount = unread.get(conversation.id) ?? 0;
      return <Link className="inbox-item" href={`/inbox/${conversation.id}`} key={conversation.id}>
        <span className="inbox-avatar">{(sender?.name ?? "C").slice(0, 1).toUpperCase()}</span>
        <div className="inbox-item-copy"><div><strong>{sender?.name ?? "CraftPool member"}</strong><span>{sender?.role.toLowerCase() ?? "member"} · {sender?.email ?? ""}</span></div><p>{lastMessage ? `${lastMessage.senderId === session.user.id ? "You: " : ""}${lastMessage.body}` : "New support request"}</p></div>
        <div className="inbox-item-meta"><time>{conversation.updatedAt.toLocaleDateString("en", { month: "short", day: "numeric" })}</time>{unreadCount > 0 && <b>{unreadCount > 99 ? "99+" : unreadCount}</b>}</div>
      </Link>;
    })}</div>}
    {totalPages > 1 && <nav className="pagination" aria-label="Support inbox pages">{page > 1 ? <Link href={`/admin/support?page=${page - 1}`}>← Previous</Link> : <span className="disabled-page">← Previous</span>}<span>{page} / {totalPages}</span>{page < totalPages ? <Link href={`/admin/support?page=${page + 1}`}>Next →</Link> : <span className="disabled-page">Next →</span>}</nav>}
  </main><SiteFooter /></>;
}
