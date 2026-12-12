import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/../auth";
import { getCurrentSeller } from "@/lib/seller";
import { prisma } from "@/lib/prisma";
import { readGroupDealTiers } from "@/lib/group-deals";
import { DealForm } from "@/components/group-deals/deal-form";
import { SiteNav } from "@/components/store/site-nav";
import { SiteFooter } from "@/components/store/site-footer";

const PAGE_SIZE = 10;
const pageSchema = z.string().regex(/^\d{1,6}$/).catch("1").default("1");

export default async function SellerGroupDealsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const access = await getCurrentSeller();
  if (!access) {
    const session = await auth();
    redirect(session?.user?.role === "ADMIN" ? "/admin" : "/account");
  }
  const params = await searchParams;
  const requestedPage = Math.max(1, Number(pageSchema.parse(params.page)));
  const dealWhere = { product: { sellerId: access.seller.id } };
  const [products, dealCount] = await Promise.all([
    prisma.product.findMany({ where: { sellerId: access.seller.id, isActive: true, stock: { gt: 0 } }, orderBy: { title: "asc" }, select: { id: true, title: true, price: true, stock: true } }),
    prisma.groupDeal.count({ where: dealWhere }),
  ]);
  const totalPages = Math.max(1, Math.ceil(dealCount / PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);
  const deals = await prisma.groupDeal.findMany({ where: dealWhere, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE, select: { id: true, status: true, deadline: true, tiers: true, product: { select: { title: true } }, _count: { select: { members: true } } } });
  return <><SiteNav /><main className="store-wrap seller-deals-page">
    <Link href="/seller" className="orders-back">← Maker studio</Link>
    <header className="dashboard-heading"><div><p className="store-eyebrow">SELL TOGETHER</p><h1>Group deals</h1><p>Set a deadline and reward your community as more buyers join.</p></div></header>
    <section className="new-product-panel"><p className="store-eyebrow">START A GROUP BUY</p><h2>New deal</h2>{products.length ? <DealForm products={products.map((product) => ({ ...product, price: Number(product.price) }))} /> : <p className="dashboard-empty">Add an active product with stock before starting a deal.</p>}</section>
    <section className="dashboard-section"><div className="dashboard-section-heading"><div><p className="store-eyebrow">YOUR OFFERS</p><h2>Recent deals</h2></div><Link href="/group-deals">View marketplace →</Link></div>
      {!deals.length ? <p className="dashboard-empty">Your group deals will appear here.</p> : <div className="seller-table-wrap"><table className="seller-table"><thead><tr><th>Product</th><th>Buyers</th><th>Tiers</th><th>Deadline</th><th>Status</th></tr></thead><tbody>{deals.map((deal) => <tr key={deal.id}><td><Link href={`/group-deals/${deal.id}`}><strong>{deal.product.title}</strong></Link></td><td>{deal._count.members}</td><td>{readGroupDealTiers(deal.tiers).map((tier) => `${tier.buyers} → ${tier.discountPercent}%`).join(" · ")}</td><td>{deal.deadline.toLocaleString("en", { dateStyle: "medium", timeStyle: "short" })}</td><td><span className={`order-status status-${deal.status.toLowerCase()}`}>{deal.status.toLowerCase()}</span></td></tr>)}</tbody></table></div>}
      {totalPages > 1 && <nav className="pagination" aria-label="Seller group deal pages">{page > 1 ? <Link href={`/seller/group-deals?page=${page - 1}`}>← Previous</Link> : <span className="disabled-page">← Previous</span>}<span>{page} / {totalPages}</span>{page < totalPages ? <Link href={`/seller/group-deals?page=${page + 1}`}>Next →</Link> : <span className="disabled-page">Next →</span>}</nav>}
    </section>
  </main><SiteFooter /></>;
}
