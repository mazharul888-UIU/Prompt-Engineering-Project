"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { auth } from "@/../auth";
import { prisma } from "@/lib/prisma";
import type { ActionState } from "./auth";

export async function submitReviewAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "CUSTOMER") return { error: "Sign in as a customer to review a product." };

  const parsed = z.object({
    productId: z.cuid(),
    rating: z.coerce.number().int().min(1).max(5),
    body: z.string().trim().max(2000).default(""),
  }).safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check your review." };

  const product = await prisma.product.findUnique({ where: { id: parsed.data.productId, isActive: true }, select: { slug: true, seller: { select: { userId: true } } } });
  if (!product) return { error: "Product not found." };
  if (product.seller.userId === session.user.id) return { error: "You can’t review your own product." };
  const purchased = await prisma.orderItem.count({
    where: { productId: parsed.data.productId, status: { in: ["PAID", "SHIPPED", "DELIVERED"] }, order: { userId: session.user.id } },
  });
  if (!purchased) return { error: "You can review this product after placing an order." };

  await prisma.$transaction(async (tx) => {
    await tx.review.upsert({
      where: { userId_productId: { userId: session.user.id, productId: parsed.data.productId } },
      create: { userId: session.user.id, productId: parsed.data.productId, rating: parsed.data.rating, body: parsed.data.body },
      update: { rating: parsed.data.rating, body: parsed.data.body },
    });
    const average = await tx.review.aggregate({ where: { productId: parsed.data.productId }, _avg: { rating: true } });
    await tx.product.update({ where: { id: parsed.data.productId }, data: { avgRating: average._avg.rating ?? 0 } });
  });

  revalidateTag("products");
  revalidateTag("reviews");
  revalidatePath(`/products/${product.slug}`);
  return { success: "Thanks for sharing your review." };
}
