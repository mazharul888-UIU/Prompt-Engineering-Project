import Stripe from "stripe";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getStripe } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

class InventoryConflict extends Error {}

async function fulfillCheckout(session: Stripe.Checkout.Session) {
  const orderId = z.cuid().safeParse(session.metadata?.orderId);
  if (!orderId.success || session.client_reference_id !== orderId.data || session.payment_status !== "paid") return;

  try {
    await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { id: orderId.data }, include: { items: true } });
      if (!order || order.stripeSession !== session.id || session.metadata?.userId !== order.userId || order.status !== "PENDING") return;
      const expectedAmount = Math.round(Number(order.total) * 100);
      if (session.currency !== "usd" || session.amount_total !== expectedAmount) throw new Error("Stripe paid amount does not match order total.");

      const claimed = await tx.order.updateMany({ where: { id: order.id, status: "PENDING", stripeSession: session.id }, data: { status: "PAID" } });
      if (!claimed.count) return;

      const shipping = z.object({
        name: z.string().trim().min(2).max(100),
        address: z.object({ line1: z.string().trim().min(3).max(120), line2: z.string().trim().max(120).nullable().optional(), city: z.string().trim().min(2).max(80), state: z.string().trim().max(80).nullable().optional(), postal_code: z.string().trim().min(2).max(20), country: z.string().trim().length(2) }),
      }).safeParse(session.collected_information?.shipping_details);
      if (!order.addressId && shipping.success) {
        const { name, address } = shipping.data;
        const savedAddress = await tx.address.create({ data: { userId: order.userId, label: "Group Buy", recipient: name, line1: address.line1, line2: address.line2 || null, city: address.city, region: address.state || null, postalCode: address.postal_code, country: address.country.toUpperCase() }, select: { id: true } });
        await tx.order.update({ where: { id: order.id }, data: { addressId: savedAddress.id } });
      }

      for (const item of order.items) {
        const updated = await tx.product.updateMany({
          where: { id: item.productId, stock: { gte: item.quantity } },
          data: { stock: { decrement: item.quantity } },
        });
        if (!updated.count) throw new InventoryConflict(`Insufficient stock for order item ${item.id}.`);
      }
      await tx.orderItem.updateMany({ where: { orderId: order.id, status: "PENDING" }, data: { status: "PAID" } });
      await tx.cartItem.deleteMany({ where: { productId: { in: order.items.map((item) => item.productId) }, cart: { userId: order.userId } } });
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    if (!(error instanceof InventoryConflict)) throw error;
    const stripe = getStripe();
    const paymentIntent = session.payment_intent;
    if (!paymentIntent) throw error;
    await stripe.refunds.create({ payment_intent: typeof paymentIntent === "string" ? paymentIntent : paymentIntent.id, metadata: { orderId: orderId.data, reason: "out_of_stock" } }, { idempotencyKey: `refund-${session.id}` });
    await prisma.order.updateMany({ where: { id: orderId.data, status: "PENDING", stripeSession: session.id }, data: { status: "CANCELLED" } });
  }
}

export async function POST(request: NextRequest) {
  const signature = request.headers.get("stripe-signature");
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!signature || !secret) return NextResponse.json({ error: "Webhook is not configured." }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(await request.text(), signature, secret);
  } catch {
    return NextResponse.json({ error: "Invalid Stripe signature." }, { status: 400 });
  }
  if (event.livemode) return NextResponse.json({ error: "Live Stripe events are not accepted." }, { status: 400 });

  try {
    if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
      await fulfillCheckout(event.data.object as Stripe.Checkout.Session);
    } else if (event.type === "checkout.session.expired" || event.type === "checkout.session.async_payment_failed") {
      const checkout = event.data.object as Stripe.Checkout.Session;
      const orderId = z.cuid().safeParse(checkout.metadata?.orderId);
      if (orderId.success) {
        await prisma.order.updateMany({ where: { id: orderId.data, stripeSession: checkout.id, status: "PENDING" }, data: { status: "CANCELLED" } });
      }
    }
    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: "Webhook processing failed." }, { status: 500 });
  }
}
