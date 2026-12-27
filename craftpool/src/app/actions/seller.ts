"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentSeller } from "@/lib/seller";
import { productSchema } from "@/lib/product-input";
import type { ActionState } from "./auth";

function parseProduct(formData: FormData) {
  return productSchema.safeParse(Object.fromEntries(formData.entries()));
}

export async function createSellerProductAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const access = await getCurrentSeller();
  if (!access) return { error: "Seller access required." };
  const parsed = parseProduct(formData);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the product details." };
  const category = await prisma.category.findUnique({ where: { id: parsed.data.categoryId }, select: { id: true } });
  if (!category) return { error: "Choose an existing category." };
  const slug = `${parsed.data.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${crypto.randomUUID().slice(0, 8)}`;
  await prisma.product.create({ data: { ...parsed.data, slug, sellerId: access.seller.id } });
  revalidatePath("/seller"); revalidatePath("/products");
  redirect("/seller#products");
}

export type SellerCategoryState = ActionState & { category?: { id: string; name: string } };

export async function createSellerCategoryAction(_: SellerCategoryState, formData: FormData): Promise<SellerCategoryState> {
  const access = await getCurrentSeller();
  if (!access) return { error: "Seller access required." };
  const parsed = z.object({ name: z.string().trim().min(2).max(60) }).safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Enter a category name." };
  const slug = parsed.data.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (!slug) return { error: "Use a category name with letters or numbers." };
  let category;
  try {
    category = await prisma.category.upsert({
      where: { slug }, update: {}, create: { name: parsed.data.name, slug }, select: { id: true, name: true },
    });
  } catch {
    return { error: "Could not create this category. Please try again." };
  }
  revalidateTag("categories"); revalidatePath("/admin"); revalidatePath("/seller"); revalidatePath("/products");
  return { success: "Category selected. You can publish your product now.", category };
}

export async function updateSellerProductAction(productId: string, _: ActionState, formData: FormData): Promise<ActionState> {
  const access = await getCurrentSeller();
  if (!access) return { error: "Seller access required." };
  const validId = z.cuid().safeParse(productId);
  const parsed = parseProduct(formData);
  if (!validId.success || !parsed.success) return { error: parsed.success ? "Invalid product." : parsed.error.issues[0]?.message ?? "Check the product details." };
  const category = await prisma.category.findUnique({ where: { id: parsed.data.categoryId }, select: { id: true } });
  if (!category) return { error: "Choose an existing category." };
  const result = await prisma.product.updateMany({ where: { id: validId.data, sellerId: access.seller.id }, data: parsed.data });
  if (!result.count) return { error: "Product not found." };
  revalidatePath("/seller"); revalidatePath(`/seller/products/${validId.data}/edit`); revalidatePath("/products");
  return { success: "Product updated." };
}

export async function updateSellerStockAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const access = await getCurrentSeller();
  if (!access) return { error: "Seller access required." };
  const parsed = z.object({
    productId: z.cuid(),
    stock: z.string().trim().regex(/^\d{1,6}$/).transform(Number).pipe(z.number().int().min(0).max(999999)),
  }).safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: "Enter a whole number from 0 to 999,999." };
  const updated = await prisma.product.updateMany({ where: { id: parsed.data.productId, sellerId: access.seller.id }, data: { stock: parsed.data.stock } });
  if (!updated.count) return { error: "Product not found." };
  revalidatePath("/seller"); revalidatePath("/products");
  return { success: "Stock updated." };
}

export async function setSellerProductActiveAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const access = await getCurrentSeller();
  if (!access) return { error: "Seller access required." };
  const parsed = z.object({ productId: z.cuid(), active: z.enum(["true", "false"]) }).safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: "Invalid product update." };
  const result = await prisma.product.updateMany({ where: { id: parsed.data.productId, sellerId: access.seller.id }, data: { isActive: parsed.data.active === "true" } });
  if (!result.count) return { error: "Product not found." };
  revalidatePath("/seller"); revalidatePath("/products");
  return { success: parsed.data.active === "true" ? "Product is back in your shop." : "Product removed from your shop." };
}

export async function updateSellerFulfillmentAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const access = await getCurrentSeller();
  if (!access) return { error: "Seller access required." };
  const parsed = z.object({ orderItemId: z.cuid(), status: z.enum(["SHIPPED", "DELIVERED"]) }).safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: "Invalid order update." };
  const result = await prisma.$transaction(async (tx) => {
    const item = await tx.orderItem.findFirst({
      where: { id: parsed.data.orderItemId, product: { sellerId: access.seller.id } },
      include: { order: { select: { id: true, status: true } } },
    });
    if (!item) return { error: "Order item not found." };
    const allowed = parsed.data.status === "SHIPPED" ? item.status === "PAID" : item.status === "SHIPPED";
    if (!allowed || item.order.status === "CANCELLED") return { error: "This status update is not allowed." };
    await tx.orderItem.update({ where: { id: item.id }, data: { status: parsed.data.status } });
    const statuses = await tx.orderItem.findMany({ where: { orderId: item.order.id }, select: { status: true } });
    const nextOrderStatus = statuses.every((line) => line.status === "DELIVERED")
      ? "DELIVERED"
      : statuses.every((line) => line.status === "SHIPPED" || line.status === "DELIVERED") ? "SHIPPED" : "PAID";
    await tx.order.update({ where: { id: item.order.id }, data: { status: nextOrderStatus } });
    return { success: "Order status updated." };
  });
  if (result.success) { revalidatePath("/seller"); revalidatePath("/account/orders"); }
  return result;
}
