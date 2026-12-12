"use server";

import { z } from "zod";
import { auth } from "@/../auth";
import { prisma } from "@/lib/prisma";
import type { ActionState } from "./auth";

const itemSchema = z.object({ productId: z.cuid(), quantity: z.number().int().min(1).max(99) });
const mergeSchema = z.array(itemSchema).max(50);
class CartRuleError extends Error {}

export async function validateGuestCartItemAction(productId: string, quantity: number) {
  const parsed = itemSchema.safeParse({ productId, quantity });
  if (!parsed.success) return { error: "Choose a valid quantity." };
  const product = await prisma.product.findUnique({ where: { id: parsed.data.productId }, select: { stock: true, isActive: true } });
  if (!product?.isActive || product.stock < 1) return { error: "This item is out of stock." };
  if (parsed.data.quantity > product.stock) return { error: `Only ${product.stock} available.`, stock: product.stock };
  return { stock: product.stock };
}

export async function addToCartAction(productId: string, quantity: number): Promise<ActionState> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Please sign in to add this to your cart." };
  const parsed = itemSchema.safeParse({ productId, quantity });
  if (!parsed.success) return { error: "Choose a valid quantity." };
  try {
    await prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({ where: { id: parsed.data.productId }, select: { stock: true, isActive: true } });
      if (!product?.isActive || product.stock < 1) throw new CartRuleError("This item is out of stock.");
      const cart = await tx.cart.upsert({ where: { userId: session.user.id }, update: {}, create: { userId: session.user.id }, select: { id: true } });
      const existing = await tx.cartItem.findUnique({ where: { cartId_productId: { cartId: cart.id, productId: parsed.data.productId } } });
      if ((existing?.quantity ?? 0) + parsed.data.quantity > product.stock) throw new CartRuleError(`Only ${product.stock} available.`);
      await tx.cartItem.upsert({
        where: { cartId_productId: { cartId: cart.id, productId: parsed.data.productId } },
        update: { quantity: { increment: parsed.data.quantity } },
        create: { cartId: cart.id, productId: parsed.data.productId, quantity: parsed.data.quantity },
      });
    });
    return { success: "Added to your cart." };
  } catch (error) {
    return { error: error instanceof CartRuleError ? error.message : "Could not add this item to your cart." };
  }
}

export async function updateCartQuantityAction(productId: string, quantity: number): Promise<ActionState> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in to update your cart." };
  const parsed = itemSchema.safeParse({ productId, quantity });
  if (!parsed.success) return { error: "Choose a valid quantity." };
  const product = await prisma.product.findUnique({ where: { id: parsed.data.productId }, select: { stock: true, isActive: true } });
  if (!product?.isActive || parsed.data.quantity > product.stock) return { error: `Only ${product?.stock ?? 0} available.` };
  const cart = await prisma.cart.findUnique({ where: { userId: session.user.id }, select: { id: true } });
  if (!cart) return { error: "Cart item not found." };
  const result = await prisma.cartItem.updateMany({
    where: { cartId: cart.id, productId: parsed.data.productId },
    data: { quantity: parsed.data.quantity },
  });
  return result.count ? { success: "Cart updated." } : { error: "Cart item not found." };
}

export async function removeFromCartAction(productId: string): Promise<ActionState> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in to update your cart." };
  const parsed = z.cuid().safeParse(productId);
  if (!parsed.success) return { error: "Invalid cart item." };
  await prisma.cartItem.deleteMany({ where: { productId: parsed.data, cart: { userId: session.user.id } } });
  return { success: "Removed from your cart." };
}

export async function mergeGuestCartAction(items: unknown): Promise<ActionState> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in to merge your cart." };
  const parsed = mergeSchema.safeParse(items);
  if (!parsed.success) return { error: "Guest cart could not be merged." };
  if (!parsed.data.length) return { success: "Cart is ready." };

  await prisma.$transaction(async (tx) => {
    const cart = await tx.cart.upsert({ where: { userId: session.user.id }, update: {}, create: { userId: session.user.id }, select: { id: true } });
    for (const item of parsed.data) {
      const product = await tx.product.findUnique({ where: { id: item.productId }, select: { stock: true, isActive: true } });
      if (!product?.isActive || product.stock < 1) continue;
      const existing = await tx.cartItem.findUnique({ where: { cartId_productId: { cartId: cart.id, productId: item.productId } }, select: { quantity: true } });
      const quantity = Math.min(product.stock, (existing?.quantity ?? 0) + item.quantity);
      await tx.cartItem.upsert({
        where: { cartId_productId: { cartId: cart.id, productId: item.productId } },
        update: { quantity },
        create: { cartId: cart.id, productId: item.productId, quantity },
      });
    }
  });
  return { success: "Guest cart merged." };
}
