"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/../auth";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";
import type { ActionState } from "./auth";

const shippingSchema = z.object({
  recipient: z.string().trim().min(2).max(100),
  line1: z.string().trim().min(3).max(120),
  line2: z.string().trim().max(120).optional(),
  city: z.string().trim().min(2).max(80),
  region: z.string().trim().max(80).optional(),
  postalCode: z.string().trim().min(2).max(20),
  country: z.string().trim().min(2).max(80),
});

export async function createCheckoutAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const session = await auth();
  if (!session?.user?.id || !session.user.email) return { error: "Sign in to continue to checkout." };
  const parsed = shippingSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check your shipping details." };

  const cart = await prisma.cart.findUnique({
    where: { userId: session.user.id },
    include: { items: { include: { product: { select: { id: true, title: true, description: true, price: true, stock: true, isActive: true } } } } },
  });
  if (!cart?.items.length) return { error: "Your cart is empty." };
  for (const item of cart.items) {
    if (!item.product.isActive || item.product.stock < item.quantity) return { error: `${item.product.title} no longer has enough stock. Update your cart and try again.` };
  }

  const totalCents = cart.items.reduce((sum, item) => sum + Number(item.product.price.mul(100)) * item.quantity, 0);
  const { line2, region, ...shipping } = parsed.data;
  const order = await prisma.order.create({
    data: {
      user: { connect: { id: session.user.id } },
      status: "PENDING",
      total: (totalCents / 100).toFixed(2),
      address: { create: { ...shipping, line2: line2 || null, region: region || null, label: "Checkout", user: { connect: { id: session.user.id } } } },
      items: { create: cart.items.map((item) => ({ product: { connect: { id: item.product.id } }, quantity: item.quantity, unitPrice: item.product.price })) },
    },
    select: { id: true },
  });

  try {
    const stripe = getStripe();
    const baseUrl = new URL(process.env.AUTH_URL ?? (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")).origin;
    const checkout = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: session.user.email,
      client_reference_id: order.id,
      metadata: { orderId: order.id, userId: session.user.id },
      payment_intent_data: { metadata: { orderId: order.id } },
      line_items: cart.items.map((item) => ({
        quantity: item.quantity,
        price_data: {
          currency: "usd",
          unit_amount: Number(item.product.price.mul(100)),
          product_data: { name: item.product.title, description: item.product.description.slice(0, 500) },
        },
      })),
      success_url: `${baseUrl}/account/orders/${order.id}?checkout=success`,
      cancel_url: `${baseUrl}/checkout?cancelled=1`,
    }, { idempotencyKey: order.id });
    if (!checkout.url) throw new Error("Stripe did not return a Checkout URL.");
    await prisma.order.update({ where: { id: order.id }, data: { stripeSession: checkout.id } });
    redirect(checkout.url);
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
    await prisma.order.update({ where: { id: order.id }, data: { status: "CANCELLED" } });
    return { error: "Checkout could not be started. Please try again." };
  }
}
