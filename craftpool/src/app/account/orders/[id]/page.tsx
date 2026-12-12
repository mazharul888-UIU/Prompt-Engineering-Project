import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/../auth";
import { prisma } from "@/lib/prisma";
import { SiteNav } from "@/components/store/site-nav";
import { SiteFooter } from "@/components/store/site-footer";
import { startOrderConversationAction } from "@/app/actions/chat";

const timeline = ["PENDING", "PAID", "SHIPPED", "DELIVERED"] as const;

export default async function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/account/orders");
  const { id } = await params;
  const parsedId = z.cuid().safeParse(id);
  if (!parsedId.success) notFound();
  const order = await prisma.order.findFirst({
    where: { id: parsedId.data, userId: session.user.id },
    select: {
      id: true, status: true, createdAt: true, total: true,
      address: { select: { recipient: true, line1: true, line2: true, city: true, region: true, postalCode: true, country: true } },
      items: { select: { id: true, quantity: true, unitPrice: true, status: true, product: { select: { id: true, title: true, slug: true } } } },
    },
  });
  if (!order) notFound();

  const currentIndex = timeline.indexOf(order.status as (typeof timeline)[number]);
  return <><SiteNav /><main className="store-wrap order-detail-page">
    <Link href="/account/orders" className="orders-back">← All orders</Link><p className="store-eyebrow">ORDER DETAILS</p><h1>Order #{order.id.slice(-8).toUpperCase()}</h1><p className="order-placed">Placed {order.createdAt.toLocaleDateString("en", { year: "numeric", month: "long", day: "numeric" })}</p>
    <section className="timeline-panel"><p className="store-eyebrow">ORDER STATUS</p><h2>{order.status === "CANCELLED" ? "This order was cancelled" : "Your order journey"}</h2>
      {order.status === "CANCELLED" ? <div className="cancelled-timeline"><span>×</span><p>Order cancelled</p></div> : <ol className="status-timeline">{timeline.map((status, index) => {
        const complete = currentIndex >= index;
        return <li className={complete ? "timeline-step is-complete" : "timeline-step"} key={status}><span className="timeline-dot">{complete ? "✓" : index + 1}</span><div><strong>{status === "PENDING" ? "Order placed" : status.charAt(0) + status.slice(1).toLowerCase()}</strong>{index === currentIndex && <small>Current status</small>}</div>{index < timeline.length - 1 && <span className="timeline-connector" />}</li>;
      })}</ol>}
    </section>
    <div className="order-detail-grid"><section className="order-items-panel"><p className="store-eyebrow">IN YOUR ORDER</p><h2>Items</h2>{order.items.map((item) => <article className="order-detail-item" key={item.id}><div><Link href={`/products/${item.product.slug}`}>{item.product.title}</Link><span>Qty {item.quantity} · ${Number(item.unitPrice).toFixed(2)} each · {item.status.toLowerCase()}</span><form action={startOrderConversationAction} className="message-seller-form"><input type="hidden" name="orderId" value={order.id} /><input type="hidden" name="productId" value={item.product.id} /><button className="text-action">Message seller</button></form></div><strong>${(Number(item.unitPrice) * item.quantity).toFixed(2)}</strong></article>)}<div className="order-detail-total"><span>Total</span><strong>${Number(order.total).toFixed(2)}</strong></div></section>
      {order.address && <section className="order-address-panel"><p className="store-eyebrow">SHIPPING TO</p><h2>{order.address.recipient}</h2><address>{order.address.line1}{order.address.line2 && <>, {order.address.line2}</>}<br />{order.address.city}{order.address.region && `, ${order.address.region}`} {order.address.postalCode}<br />{order.address.country}</address></section>}
    </div>
  </main><SiteFooter /></>;
}
