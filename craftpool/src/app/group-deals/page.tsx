import Link from "next/link";
import { z } from "zod";
import { GroupDealStatus } from "@prisma/client";
import { auth } from "@/../auth";
import { prisma } from "@/lib/prisma";
import { readGroupDealTiers } from "@/lib/group-deals";
import { DealCard } from "@/components/group-deals/deal-card";
import { SiteNav } from "@/components/store/site-nav";
import { SiteFooter } from "@/components/store/site-footer";
import type { Metadata } from "next";

const PAGE_SIZE = 12;
const pageSchema = z.string().regex(/^\d{1,6}$/).catch("1").default("1");
export const metadata: Metadata = { title: "Group deals", description: "Join a group buy on handmade goods and unlock lower prices together.", alternates: { canonical: "/group-deals" } };

export default async function GroupDealsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const session = await auth();
  const params = await searchParams;
  const requestedPage = Math.max(1, Number(pageSchema.parse(params.page)));
  const where = { status: { in: [GroupDealStatus.ACTIVE, GroupDealStatus.PROCESSING, GroupDealStatus.SUCCEEDED, GroupDealStatus.FAILED] } };
  const total = await prisma.groupDeal.count({ where });
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);
  const deals = await prisma.groupDeal.findMany({
    where,
    orderBy: [{ status: "asc" }, { deadline: "asc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    select: {
      id: true, status: true, deadline: true, tiers: true, finalParticipantCount: true, finalDiscountPercent: true,
      product: { select: { title: true, slug: true, price: true, images: true, seller: { select: { shopName: true } } } },
      _count: { select: { members: true } },
      members: { where: session?.user?.id ? { userId: session.user.id } : { id: "__none__" }, take: 1, select: { paymentUrl: true, order: { select: { status: true } } } },
    },
  });

  return <><SiteNav /><main className="store-wrap group-deals-page">
    <header className="group-deals-heading"><p className="store-eyebrow">A LITTLE MORE, TOGETHER</p><h1>Group <em>deals</em></h1><p>Join a group of makers’ fans. The more people join before the deadline, the lower everyone’s price.</p>{session?.user?.role === "SELLER" && <Link className="store-button" href="/seller/group-deals">Create a deal</Link>}</header>
    {!deals.length ? <section className="inbox-empty"><span>✳</span><h2>No group deals are open yet.</h2><p>Check back soon to save together on handcrafted finds.</p><Link className="store-button" href="/products">Shop all finds</Link></section> : <div className="group-deal-grid">{deals.map((deal) => {
      const membership = deal.members[0];
      return <DealCard key={deal.id} deal={{
        id: deal.id, status: deal.status, deadline: deal.deadline.toISOString(), tiers: readGroupDealTiers(deal.tiers), participantCount: deal._count.members,
        finalParticipantCount: deal.finalParticipantCount, finalDiscountPercent: deal.finalDiscountPercent, basePrice: Number(deal.product.price),
        product: { title: deal.product.title, slug: deal.product.slug, image: deal.product.images[0] ?? "/file.svg", seller: deal.product.seller.shopName },
        joined: Boolean(membership), paymentUrl: membership?.paymentUrl ?? null, orderStatus: membership?.order?.status ?? null,
      }} />;
    })}</div>}
    {totalPages > 1 && <nav className="pagination" aria-label="Group deal pages">{page > 1 ? <Link href={`/group-deals?page=${page - 1}`}>← Previous</Link> : <span className="disabled-page">← Previous</span>}<span>{page} / {totalPages}</span>{page < totalPages ? <Link href={`/group-deals?page=${page + 1}`}>Next →</Link> : <span className="disabled-page">Next →</span>}</nav>}
  </main><SiteFooter /></>;
}
