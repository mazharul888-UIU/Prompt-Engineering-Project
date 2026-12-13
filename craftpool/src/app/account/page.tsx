import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/../auth";
import { prisma } from "@/lib/prisma";
import { SiteNav } from "@/components/store/site-nav";
import { SiteFooter } from "@/components/store/site-footer";

export default async function AccountDashboard() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { name: true, email: true, role: true, orders: { orderBy: { createdAt: "desc" }, take: 3, select: { id: true, status: true, total: true, createdAt: true, _count: { select: { items: true } } } }, _count: { select: { orders: true, addresses: true } } },
  });
  if (!user) redirect("/login");
  if (user.role === "SELLER") redirect("/seller");
  if (user.role === "ADMIN") redirect("/admin");

  return <><SiteNav /><main className="store-wrap dashboard-page customer-dashboard">
    <header className="dashboard-heading"><div><p className="store-eyebrow">YOUR CRAFTPOOL</p><h1>Welcome back, {user.name.split(" ")[0]}</h1><p>Pick up where you left off, track deliveries, and keep your details up to date.</p></div><div className="seller-dashboard-actions"><Link className="seller-secondary-button" href="/account/profile">Profile &amp; addresses</Link><Link className="seller-button" href="/products">Explore the shop</Link></div></header>
    <section className="seller-stats customer-stats"><article><span>YOUR ORDERS</span><strong>{user._count.orders}</strong><small>Track purchases and delivery updates</small></article><article><span>SAVED ADDRESSES</span><strong>{user._count.addresses}</strong><small>Ready for a quicker checkout</small></article><article><span>ACCOUNT</span><strong>Customer</strong><small>{user.email}</small></article></section>
    <section className="dashboard-section"><div className="dashboard-section-heading"><div><p className="store-eyebrow">RECENT ACTIVITY</p><h2>Recent orders</h2></div><Link href="/account/orders">All orders →</Link></div>
      {!user.orders.length ? <div className="customer-empty"><h3>Your next favorite find is waiting.</h3><p>Browse handmade goods and your orders will show up here.</p><Link className="seller-button" href="/products">Browse products</Link></div> : <div className="customer-order-list">{user.orders.map((order) => <Link className="customer-order-card" href={`/account/orders/${order.id}`} key={order.id}><div><span className="order-label">ORDER #{order.id.slice(-8).toUpperCase()}</span><time>{order.createdAt.toLocaleDateString("en", { year: "numeric", month: "short", day: "numeric" })}</time></div><span className={`order-status status-${order.status.toLowerCase()}`}>{order.status.toLowerCase()}</span><span>{order._count.items} {order._count.items === 1 ? "item" : "items"}</span><strong>${Number(order.total).toFixed(2)}</strong><span className="order-open">View order →</span></Link>)}</div>}
    </section>
    <section className="customer-quick-links"><Link href="/inbox"><strong>Messages</strong><span>Talk to sellers or support</span>→</Link><Link href="/account/profile"><strong>Profile &amp; addresses</strong><span>Manage your personal details</span>→</Link><Link href="/group-deals"><strong>Group deals</strong><span>Join together for a better price</span>→</Link></section>
  </main><SiteFooter /></>;
}
