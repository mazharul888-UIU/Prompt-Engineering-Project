"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentSeller } from "@/lib/seller";
import type { ActionState } from "./auth";

const imageList = z.string().transform((value, context) => {
  let data: unknown;
  try { data = JSON.parse(value); } catch { context.addIssue({ code: "custom", message: "Invalid image list." }); return z.NEVER; }
  const parsed = z.array(z.url({ protocol: /^https?$/ })).max(8).safeParse(data);
  if (!parsed.success) { context.addIssue({ code: "custom", message: "Use up to 8 valid image URLs." }); return z.NEVER; }
  return parsed.data;
});

const productSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(5000),
  price: z.string().trim().regex(/^\$?(?:\d{1,7}|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/, "Enter a price like 24.99 or 1,000.00.").transform((value) => Number(value.replace(/[$,]/g, ""))).pipe(z.number().finite().positive().max(1000000)),
  stock: z.string().trim().regex(/^\d{1,6}$/, "Stock must be a whole number between 0 and 999,999.").transform(Number).pipe(z.number().int().min(0).max(999999)),
  categoryId: z.cuid(),
  images: imageList,
});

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
  return { success: "Product added." };
}

export async function createInitialSellerCategoryAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const access = await getCurrentSeller();
  if (!access) return { error: "Seller access required." };
  const parsed = z.object({ name: z.string().trim().min(2).max(60) }).safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Enter a category name." };
  const slug = parsed.data.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (!slug) return { error: "Use a category name with letters or numbers." };
  try {
    await prisma.$transaction(async (tx) => {
      if (await tx.category.count()) throw new Error("CATEGORY_EXISTS");
      await tx.category.create({ data: { name: parsed.data.name, slug } });
    }, { isolationLevel: "Serializable" });
  } catch {
    return { error: "A category is already available, or this name is already used. Refresh and choose it from the list." };
  }
  revalidatePath("/seller"); revalidatePath("/products");
  return { success: "Category created. You can now add your product." };
}

export async function updateSellerProductAction(productId: string, _: ActionState, formData: FormData): Promise<ActionState> {
  const access = await getCurrentSeller();
  if (!access) return { error: "Seller access required." };
  const validId = z.cuid().safeParse(productId);
  const parsed = parseProduct(formData);
  if (!validId.success || !parsed.success) return { error: parsed.success ? "Invalid product." : parsed.error.issues[0]?.message ?? "Check the product details." };
  const category = await prisma.category.findUnique({ where: { id: parsed.data.categoryId }, select: { id: true } });
  if (!category) return { error: "Choose an existing category." };
  const result = await prisma.product.updateMany({ where: { id: validId.data, sellerId: access.seller.id }, data: { ...parsed.data, isActive: true } });
  if (!result.count) return { error: "Product not found." };
  revalidatePath("/seller"); revalidatePath("/products");
  return { success: "Product updated." };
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
