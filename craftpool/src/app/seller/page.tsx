import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { auth } from "@/../auth";
import { getCurrentSeller } from "@/lib/seller";
import { prisma } from "@/lib/prisma";
import { SellerProductList } from "@/components/seller/product-list";
import { FulfillmentButton } from "@/components/seller/seller-actions";
import { startOrderConversationAction } from "@/app/actions/chat";
import { SiteNav } from "@/components/store/site-nav";
import { SiteFooter } from "@/components/store/site-footer";

const pageSchema = z.string().regex(/^\d{1,6}$/).catch("1").default("1");
const PAGE_SIZE = 10;

export default async function SellerDashboard({ searchParams }: { searchParams: Promise<{ productsPage?: string; ordersPage?: string; productQuery?: string; productStatus?: string }> }) {
  const access = await getCurrentSeller();
  if (!access) {
    const session = await auth();
    redirect(session?.user?.role === "ADMIN" ? "/admin" : "/account");
  }
  const params = await searchParams;
  const productsRequested = Math.max(1, Number(pageSchema.parse(params.productsPage)));
  const ordersRequested = Math.max(1, Number(pageSchema.parse(params.ordersPage)));
  const productQuery = z.string().trim().max(80).catch("").parse(params.productQuery ?? "");
  const productStatus = z.enum(["all", "live", "sold-out", "removed"]).catch("all").parse(params.productStatus ?? "all");
  const sellerId = access.seller.id;
  const productWhere: Prisma.ProductWhereInput = { sellerId,
    ...(productQuery ? { title: { contains: productQuery, mode: "insensitive" } } : {}),
    ...(productStatus === "live" ? { isActive: true, stock: { gt: 0 } } : productStatus === "sold-out" ? { isActive: true, stock: 0 } : productStatus === "removed" ? { isActive: false } : {}),
  };
  const orderWhere = { items: { some: { product: { sellerId } } } };
  const [productCount, filteredProductCount, orderPageCount, sales] = await Promise.all([
    prisma.product.count({ where: { sellerId } }),
    prisma.product.count({ where: productWhere }),
    prisma.order.count({ where: orderWhere }),
    prisma.$queryRaw<Array<{ revenue: number; units: bigint; orders: bigint }>>`
      SELECT COALESCE(SUM(oi."unitPrice" * oi."quantity")::double precision, 0) AS "revenue",
        COALESCE(SUM(oi."quantity"), 0) AS "units", COUNT(DISTINCT oi."orderId") AS "orders"
      FROM "OrderItem" AS oi INNER JOIN "Product" AS p ON p."id" = oi."productId"
      WHERE p."sellerId" = ${sellerId} AND oi."status" IN ('PAID', 'SHIPPED', 'DELIVERED')
    `,
  ]);
  const productPages = Math.max(1, Math.ceil(filteredProductCount / PAGE_SIZE));
  const orderPages = Math.max(1, Math.ceil(orderPageCount / PAGE_SIZE));
  const productPage = Math.min(productsRequested, productPages);
  const orderPage = Math.min(ordersRequested, orderPages);
  const [products, orders] = await Promise.all([prisma.product.findMany({
    where: productWhere, orderBy: { createdAt: "desc" }, skip: (productPage - 1) * PAGE_SIZE, take: PAGE_SIZE,
    select: { id: true, title: true, slug: true, price: true, stock: true, isActive: true, images: true, category: { select: { name: true } } },
  }), prisma.order.findMany({
    where: orderWhere,
    orderBy: { createdAt: "desc" },
    skip: (orderPage - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    select: { id: true, status: true, createdAt: true, address: { select: { recipient: true, city: true, country: true } }, items: { where: { product: { sellerId } }, select: { id: true, quantity: true, unitPrice: true, status: true, product: { select: { id: true, title: true, slug: true } } } } },
  })]);
  const revenue = Number(sales[0]?.revenue ?? 0);
  const soldUnits = Number(sales[0]?.units ?? 0);
  const soldOrders = Number(sales[0]?.orders ?? 0);

  function paginationHref(key: "productsPage" | "ordersPage", page: number) {
    const query = new URLSearchParams();
    if (productQuery) query.set("productQuery", productQuery);
    if (productStatus !== "all") query.set("productStatus", productStatus);
    if (key === "productsPage") query.set("productsPage", String(page)); else query.set("ordersPage", String(page));
    if (key !== "productsPage" && productPage > 1) query.set("productsPage", String(productPage));
    if (key !== "ordersPage" && orderPage > 1) query.set("ordersPage", String(orderPage));
    return `/seller?${query.toString()}#${key === "productsPage" ? "products" : "orders"}`;
  }

  return <><SiteNav /><main className="store-wrap dashboard-page">
    <header className="dashboard-heading"><div><p className="store-eyebrow">MAKER STUDIO</p><h1>Welcome, {access.seller.shopName}</h1><p>Manage your shop, orders, messages, and earnings.</p></div><div className="seller-dashboard-actions"><Link className="seller-secondary-button" href="/account/profile">Profile &amp; addresses</Link><Link className="seller-secondary-button" href="/inbox">Messages</Link><Link className="seller-secondary-button" href="/seller/group-deals">Group deals</Link><Link className="seller-button" href="/seller/products/new">Add a product <span>+</span></Link></div></header>
    <section className="seller-stats"><article><span>SALES</span><strong>${revenue.toFixed(2)}</strong><small>Paid orders and fulfilled sales</small></article><article><span>ITEMS SOLD</span><strong>{soldUnits}</strong><small>Across {soldOrders} orders</small></article><article><span>PRODUCTS</span><strong>{productCount}</strong><small>Active and archived listings</small></article></section>
    <section className="dashboard-section" id="products"><div className="dashboard-section-heading"><div><p className="store-eyebrow">YOUR CRAFT</p><h2>Products</h2></div><span>{filteredProductCount} of {productCount} listings</span></div>
      <form action="/seller" className="seller-product-filters"><label>Find a product<input type="search" name="productQuery" maxLength={80} placeholder="Search by name" defaultValue={productQuery} /></label><label>Status<select name="productStatus" defaultValue={productStatus}><option value="all">All listings</option><option value="live">Live</option><option value="sold-out">Sold out</option><option value="removed">Removed</option></select></label><button className="seller-secondary-button">Apply filters</button>{(productQuery || productStatus !== "all") && <Link href="/seller#products">Clear</Link>}</form>
      <SellerProductList filtered={Boolean(productQuery || productStatus !== "all")} products={products.map((product) => ({ ...product, price: Number(product.price) }))} />
      {productPages > 1 && <nav className="pagination">{productPage > 1 ? <Link href={paginationHref("productsPage", productPage - 1)}>← Previous</Link> : <span className="disabled-page">← Previous</span>}<span>{productPage} / {productPages}</span>{productPage < productPages ? <Link href={paginationHref("productsPage", productPage + 1)}>Next →</Link> : <span className="disabled-page">Next →</span>}</nav>}
    </section>
    <section className="dashboard-section" id="orders"><div className="dashboard-section-heading"><div><p className="store-eyebrow">CUSTOMER PURCHASES</p><h2>Orders</h2></div><span>{orderPageCount} orders</span></div>
      {!orders.length ? <p className="dashboard-empty">Your customer orders will appear here.</p> : <div className="seller-order-list">{orders.map((order) => <article className="seller-order-card" key={order.id}><header><div><span className="order-label">ORDER</span><strong> #{order.id.slice(-8).toUpperCase()}</strong><time>{order.createdAt.toLocaleDateString("en", { year: "numeric", month: "short", day: "numeric" })}</time></div><span className={`order-status status-${order.status.toLowerCase()}`}>{order.status.toLowerCase()}</span></header>
        <div className="seller-order-address">Ship to {order.address?.recipient ?? "Customer"}{order.address ? ` · ${order.address.city}, ${order.address.country}` : ""}</div>
        {order.items.map((item) => <div className="seller-order-item" key={item.id}><Link href={`/products/${item.product.slug}`}>{item.product.title}</Link><span>Qty {item.quantity} · ${Number(item.unitPrice).toFixed(2)}</span><form action={startOrderConversationAction} className="message-buyer-form"><input type="hidden" name="orderId" value={order.id} /><input type="hidden" name="productId" value={item.product.id} /><button type="submit">Message buyer</button></form>{item.status === "PAID" ? <FulfillmentButton orderItemId={item.id} status={item.status} nextStatus="SHIPPED" /> : item.status === "SHIPPED" ? <FulfillmentButton orderItemId={item.id} status={item.status} nextStatus="DELIVERED" /> : <span className={`order-status status-${item.status.toLowerCase()}`}>{item.status.toLowerCase()}</span>}</div>)}
      </article>)}</div>}
      {orderPages > 1 && <nav className="pagination">{orderPage > 1 ? <Link href={paginationHref("ordersPage", orderPage - 1)}>← Previous</Link> : <span className="disabled-page">← Previous</span>}<span>{orderPage} / {orderPages}</span>{orderPage < orderPages ? <Link href={paginationHref("ordersPage", orderPage + 1)}>Next →</Link> : <span className="disabled-page">Next →</span>}</nav>}
    </section>
  </main><SiteFooter /></>;
}
