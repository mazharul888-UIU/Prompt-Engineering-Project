import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/../auth";
import { prisma } from "@/lib/prisma";
import { SiteNav } from "@/components/store/site-nav";
import { SiteFooter } from "@/components/store/site-footer";

const pageSchema = z.string().regex(/^\d{1,6}$/).catch("1").default("1");
const PAGE_SIZE = 10;

export default async function OrderListPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/account/orders");
  const query = await searchParams;
  const requestedPage = Math.max(1, Number(pageSchema.parse(query.page)));
  const where = { userId: session.user.id };
  const total = await prisma.order.count({ where });
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);
  const orders = await prisma.order.findMany({
    where,
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    select: { id: true, status: true, createdAt: true, total: true, _count: { select: { items: true } } },
  });

  return <><SiteNav /><main className="store-wrap orders-page">
    <Link href="/account" className="orders-back">← Account</Link><p className="store-eyebrow">YOUR CRAFTPOOL</p><h1>Your orders</h1>
    {!orders.length ? <section className="orders-empty"><span>✳</span><h2>No orders just yet.</h2><p>Your handmade finds will show up here.</p><Link href="/products" className="store-button">Browse the shop</Link></section> : <>
      <div className="order-list">{orders.map((order) => <Link href={`/account/orders/${order.id}`} className="order-list-card" key={order.id}>
        <div><span className="order-label">ORDER</span><strong>#{order.id.slice(-8).toUpperCase()}</strong><time dateTime={order.createdAt.toISOString()}>{order.createdAt.toLocaleDateString("en", { year: "numeric", month: "short", day: "numeric" })}</time></div>
        <div><span className={`order-status status-${order.status.toLowerCase()}`}>{order.status.toLowerCase()}</span><span>{order._count.items} {order._count.items === 1 ? "item" : "items"}</span></div>
        <strong className="order-list-total">${Number(order.total).toFixed(2)}</strong><span className="order-open">View order →</span>
      </Link>)}</div>
      {totalPages > 1 && <nav className="pagination" aria-label="Order pages">{page > 1 ? <Link href={`/account/orders?page=${page - 1}`}>← Previous</Link> : <span className="disabled-page">← Previous</span>}<span>{page} / {totalPages}</span>{page < totalPages ? <Link href={`/account/orders?page=${page + 1}`}>Next →</Link> : <span className="disabled-page">Next →</span>}</nav>}
    </>}
  </main><SiteFooter /></>;
}
