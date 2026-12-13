import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/../auth";
import { prisma } from "@/lib/prisma";
import { startSupportConversationAction } from "@/app/actions/chat";
import { SiteNav } from "@/components/store/site-nav";
import { SiteFooter } from "@/components/store/site-footer";

const PAGE_SIZE = 10;
const pageSchema = z.string().regex(/^\d{1,6}$/).catch("1").default("1");

export default async function InboxPage({ searchParams }: { searchParams: Promise<{ page?: string; support?: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/inbox");
  const params = await searchParams;
  const parsedQuery = z.object({ page: pageSchema, support: z.enum(["unavailable", "limited"]).optional().catch(undefined) }).parse(params);
  const requestedPage = Math.max(1, Number(parsedQuery.page));
  const where = { userId: session.user.id };
  const total = await prisma.conversationParticipant.count({ where });
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);
  const memberships = await prisma.conversationParticipant.findMany({
    where,
    orderBy: { conversation: { updatedAt: "desc" } },
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    select: { conversationId: true, lastReadAt: true, conversation: { select: {
      id: true, key: true, updatedAt: true,
      product: { select: { title: true } },
      order: { select: { id: true } },
      participants: { where: { userId: { not: session.user.id } }, select: { user: { select: { name: true, sellerProfile: { select: { shopName: true } } } } } },
      messages: { orderBy: { createdAt: "desc" }, take: 1, select: { senderId: true, body: true } },
    } } },
  });
  const unreadRows = await prisma.$queryRaw<Array<{ conversationId: string; count: number }>>`
    SELECT p."conversationId", COUNT(m."id")::int AS "count"
    FROM "ConversationParticipant" AS p
    LEFT JOIN "Message" AS m ON m."conversationId" = p."conversationId"
      AND m."senderId" <> p."userId"
      AND (p."lastReadAt" IS NULL OR m."createdAt" > p."lastReadAt")
    WHERE p."userId" = ${session.user.id}
    GROUP BY p."conversationId"
  `;
  const unreadCounts = new Map(unreadRows.map((row) => [row.conversationId, row.count]));

  return <><SiteNav /><main className="store-wrap inbox-page">
    <div className="inbox-heading"><div><p className="store-eyebrow">GOOD CONVERSATIONS</p><h1>Your inbox</h1><p>Keep in touch with the makers behind your favorite finds.</p></div>{session.user.role === "ADMIN" ? <Link className="store-button" href="/admin/support">Manage support</Link> : <form action={startSupportConversationAction}><button className="store-button">Message support</button></form>}</div>
    {parsedQuery.support === "unavailable" && <p className="inbox-support-notice">Support is not set up yet. <Link href="/setup-admin">Create the first admin account</Link> to start receiving support messages.</p>}{parsedQuery.support === "limited" && <p className="form-error">You’ve started too many conversations. Try again later.</p>}
    {!memberships.length ? <section className="inbox-empty"><span>✳</span><h2>No messages yet.</h2><p>Message a maker from a product or order page whenever you need a hand.</p><Link className="store-button" href="/products">Explore handmade finds</Link></section> : <div className="inbox-list">{memberships.map((membership) => {
      const conversation = membership.conversation;
      const other = conversation.participants[0]?.user;
      const lastMessage = conversation.messages[0];
      const unread = unreadCounts.get(membership.conversationId) ?? 0;
      const context = conversation.product?.title ?? (conversation.order ? `Order #${conversation.order.id.slice(-8).toUpperCase()}` : conversation.key.startsWith("support:") ? "CraftPool support" : "Direct message");
      return <Link className="inbox-item" href={`/inbox/${conversation.id}`} key={conversation.id}>
        <span className="inbox-avatar">{(other?.sellerProfile?.shopName ?? other?.name ?? "C").slice(0, 1).toUpperCase()}</span>
        <div className="inbox-item-copy"><div><strong>{other?.sellerProfile?.shopName ?? other?.name ?? "CraftPool support"}</strong><span>{context}</span></div><p>{lastMessage ? `${lastMessage.senderId === session.user.id ? "You: " : ""}${lastMessage.body}` : "Start the conversation"}</p></div>
        <div className="inbox-item-meta"><time>{conversation.updatedAt.toLocaleDateString("en", { month: "short", day: "numeric" })}</time>{unread > 0 && <b>{unread > 99 ? "99+" : unread}</b>}</div>
      </Link>;
    })}</div>}
    {totalPages > 1 && <nav className="pagination" aria-label="Inbox pages">{page > 1 ? <Link href={`/inbox?page=${page - 1}`}>← Previous</Link> : <span className="disabled-page">← Previous</span>}<span>{page} / {totalPages}</span>{page < totalPages ? <Link href={`/inbox?page=${page + 1}`}>Next →</Link> : <span className="disabled-page">Next →</span>}</nav>}
  </main><SiteFooter /></>;
}
