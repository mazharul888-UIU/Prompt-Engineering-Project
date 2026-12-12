import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { auth } from "@/../auth";
import { prisma } from "@/lib/prisma";
import { dealPriceInCents, readGroupDealTiers } from "@/lib/group-deals";
import { DealCard } from "@/components/group-deals/deal-card";
import { SiteNav } from "@/components/store/site-nav";
import { SiteFooter } from "@/components/store/site-footer";
import type { Metadata } from "next";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  if (!z.cuid().safeParse(id).success) return { title: "Group deal not found", robots: { index: false, follow: false } };
  const deal = await prisma.groupDeal.findUnique({ where: { id }, select: { product: { select: { title: true, description: true, images: true } } } });
  if (!deal) return { title: "Group deal not found", robots: { index: false, follow: false } };
  const description = deal.product.description.slice(0, 160);
  return { title: `${deal.product.title} group deal`, description, alternates: { canonical: `/group-deals/${id}` }, openGraph: { title: `${deal.product.title} group deal`, description, ...(deal.product.images[0] ? { images: [deal.product.images[0]] } : {}) } };
}

export default async function GroupDealDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.cuid().safeParse(id).success) notFound();
  const session = await auth();
  const deal = await prisma.groupDeal.findUnique({
    where: { id },
    select: {
      id: true, status: true, deadline: true, tiers: true, finalParticipantCount: true, finalDiscountPercent: true,
      product: { select: { title: true, slug: true, description: true, price: true, images: true, seller: { select: { shopName: true } } } },
      _count: { select: { members: true } },
      members: { where: session?.user?.id ? { userId: session.user.id } : { id: "__none__" }, take: 1, select: { paymentUrl: true, order: { select: { status: true } } } },
    },
  });
  if (!deal) notFound();
  const membership = deal.members[0];
  const tiers = readGroupDealTiers(deal.tiers);
  return <><SiteNav /><main className="store-wrap group-deal-detail">
    <Link href="/group-deals" className="orders-back">← All group deals</Link>
    <DealCard deal={{
      id: deal.id, status: deal.status, deadline: deal.deadline.toISOString(), tiers, participantCount: deal._count.members,
      finalParticipantCount: deal.finalParticipantCount, finalDiscountPercent: deal.finalDiscountPercent, basePrice: Number(deal.product.price),
      product: { title: deal.product.title, slug: deal.product.slug, image: deal.product.images[0] ?? "/file.svg", seller: deal.product.seller.shopName },
      joined: Boolean(membership), paymentUrl: membership?.paymentUrl ?? null, orderStatus: membership?.order?.status ?? null,
    }} />
    <section className="group-deal-details"><p className="store-eyebrow">HOW THE PRICE DROPS</p><h1>Every buyer gets the final price.</h1><p>{deal.product.description}</p><ol>{tiers.map((tier) => <li key={tier.buyers}><strong>{tier.buyers} buyers</strong><span>{tier.discountPercent}% off · ${(dealPriceInCents(Number(deal.product.price), tier.discountPercent) / 100).toFixed(2)} each</span></li>)}</ol><p className="seller-muted">If the first tier is not reached by the deadline, the deal ends without creating orders or payment links.</p></section>
  </main><SiteFooter /></>;
}
