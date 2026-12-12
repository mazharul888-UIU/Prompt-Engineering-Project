import Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";
import { dealPriceInCents, discountForParticipants, readGroupDealTiers } from "@/lib/group-deals";
import { getPusher } from "@/lib/pusher";

const PAYMENT_LINK_BATCH_SIZE = 10;

function appUrl() {
  return new URL(process.env.AUTH_URL ?? (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")).origin;
}

async function createGroupOrder(dealId: string, participantId: string, productId: string, unitPrice: string) {
  return prisma.$transaction(async (tx) => {
    const participantRows = await tx.$queryRaw<Array<{ orderId: string | null; userId: string }>>`
      SELECT "orderId", "userId" FROM "GroupDealParticipant" WHERE "id" = ${participantId} FOR UPDATE
    `;
    const participant = participantRows[0];
    if (!participant) return null;
    if (participant.orderId) return participant.orderId;
    const order = await tx.order.create({
      data: { userId: participant.userId, total: unitPrice, items: { create: { productId, quantity: 1, unitPrice } } },
      select: { id: true },
    });
    await tx.groupDealParticipant.updateMany({ where: { id: participantId, orderId: null }, data: { orderId: order.id } });
    return order.id;
  });
}

async function createPaymentLink(stripe: Stripe, deal: { id: string; productId: string; product: { title: string; description: string; price: { toString(): string }; images: string[] } }, participant: { id: string; userId: string; paymentUrl: string | null; orderId: string | null; user: { email: string } }, priceCents: number) {
  if (participant.paymentUrl) return;
  const unitPrice = (priceCents / 100).toFixed(2);
  const orderId = participant.orderId ?? await createGroupOrder(deal.id, participant.id, deal.productId, unitPrice);
  if (!orderId) throw new Error(`Missing order for group participant ${participant.id}.`);
  const url = appUrl();
  const allowedCountries = (process.env.GROUP_DEAL_SHIPPING_COUNTRIES ?? "US,CA,GB,AU,BD,IN").split(",").map((country) => country.trim().toUpperCase()).filter(Boolean) as Stripe.Checkout.SessionCreateParams.ShippingAddressCollection.AllowedCountry[];
  const checkout = await stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: participant.user.email,
    client_reference_id: orderId,
    metadata: { orderId, userId: participant.userId, groupDealId: deal.id, groupDealParticipantId: participant.id },
    payment_intent_data: { metadata: { orderId, userId: participant.userId, groupDealId: deal.id } },
    shipping_address_collection: { allowed_countries: allowedCountries },
    line_items: [{ quantity: 1, price_data: { currency: "usd", unit_amount: priceCents, product_data: { name: deal.product.title, description: deal.product.description.slice(0, 500), ...(deal.product.images[0] ? { images: [deal.product.images[0]] } : {}) } } }],
    success_url: `${url}/account/orders/${orderId}?groupDeal=paid`,
    cancel_url: `${url}/account/orders/${orderId}?groupDeal=payment-cancelled`,
  }, { idempotencyKey: `group-deal:${deal.id}:${participant.id}` });
  if (!checkout.url) throw new Error(`Stripe did not return a payment URL for participant ${participant.id}.`);
  await prisma.$transaction([
    prisma.order.update({ where: { id: orderId }, data: { stripeSession: checkout.id } }),
    prisma.groupDealParticipant.update({ where: { id: participant.id }, data: { orderId, paymentUrl: checkout.url } }),
  ]);
}

export async function closeExpiredGroupDeals() {
  const now = new Date();
  const dueDeals = await prisma.groupDeal.findMany({
    where: { status: { in: ["ACTIVE", "PROCESSING"] }, deadline: { lte: now } },
    take: 5,
    orderBy: [{ updatedAt: "asc" }, { deadline: "asc" }],
    include: { product: { select: { id: true, title: true, description: true, price: true, images: true } } },
  });
  const stripe = getStripe();
  let completed = 0;
  let failed = 0;

  for (const deal of dueDeals) {
    try {
      if (deal.status === "ACTIVE") {
        const claimed = await prisma.groupDeal.updateMany({ where: { id: deal.id, status: "ACTIVE", deadline: { lte: now } }, data: { status: "PROCESSING" } });
        if (!claimed.count) continue;
        const [participantCount, rawTiers] = await Promise.all([
          prisma.groupDealParticipant.count({ where: { groupDealId: deal.id } }),
          Promise.resolve(deal.tiers),
        ]);
        const tiers = readGroupDealTiers(rawTiers);
        const discount = discountForParticipants(tiers, participantCount);
        const finalPriceCents = dealPriceInCents(Number(deal.product.price), discount);
        if (!participantCount || !tiers.length || !discount) {
          await prisma.groupDeal.update({ where: { id: deal.id }, data: { status: "FAILED", finalParticipantCount: participantCount, finalDiscountPercent: 0, finalUnitPrice: deal.product.price } });
          try { await getPusher().trigger(`group-deal-${deal.id}`, "deal-finalized", { status: "FAILED", participantCount }); } catch { /* The database remains the source of truth. */ }
          completed++;
          continue;
        }
        await prisma.groupDeal.update({ where: { id: deal.id }, data: { finalParticipantCount: participantCount, finalDiscountPercent: discount, finalUnitPrice: (finalPriceCents / 100).toFixed(2) } });
      }

      const finalDeal = await prisma.groupDeal.findUnique({ where: { id: deal.id }, select: { finalDiscountPercent: true, finalParticipantCount: true } });
      if (finalDeal?.finalDiscountPercent == null || finalDeal.finalParticipantCount == null) throw new Error(`Deal ${deal.id} is missing its final tier.`);
      const finalPriceCents = dealPriceInCents(Number(deal.product.price), finalDeal.finalDiscountPercent);
      const participants = await prisma.groupDealParticipant.findMany({
        where: { groupDealId: deal.id, paymentUrl: null },
        orderBy: { joinedAt: "asc" },
        take: PAYMENT_LINK_BATCH_SIZE,
        include: { user: { select: { email: true } }, order: { select: { id: true } } },
      });
      for (const participant of participants) await createPaymentLink(stripe, deal, { ...participant, orderId: participant.order?.id ?? participant.orderId }, finalPriceCents);
      const remaining = await prisma.groupDealParticipant.count({ where: { groupDealId: deal.id, paymentUrl: null } });
      if (remaining) {
        await prisma.groupDeal.update({ where: { id: deal.id }, data: { updatedAt: new Date() } });
        try { await getPusher().trigger(`group-deal-${deal.id}`, "deal-links-progress", { linksReady: finalDeal.finalParticipantCount - remaining }); } catch { /* The database remains the source of truth. */ }
        continue;
      }
      const closed = await prisma.groupDeal.updateMany({ where: { id: deal.id, status: "PROCESSING" }, data: { status: "SUCCEEDED" } });
      if (closed.count) {
        try { await getPusher().trigger(`group-deal-${deal.id}`, "deal-finalized", { status: "SUCCEEDED", participantCount: finalDeal.finalParticipantCount, discountPercent: finalDeal.finalDiscountPercent }); } catch { /* The database remains the source of truth. */ }
        completed++;
      }
    } catch (error) {
      failed++;
      console.error("Group deal close failed", deal.id, error);
    }
  }
  return { found: dueDeals.length, completed, failed };
}
