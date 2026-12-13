"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/../auth";
import { prisma } from "@/lib/prisma";
import { productSchema } from "@/lib/product-input";
import type { ActionState } from "./auth";

async function isAdmin() {
  const session = await auth();
  return session?.user?.role === "ADMIN" ? session : null;
}

const adminProductSchema = productSchema.extend({ sellerId: z.cuid() });

export async function createAdminProductAction(_: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await isAdmin())) return { error: "Admin access required." };
  const parsed = adminProductSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the product details." };
  const { sellerId, categoryId, ...data } = parsed.data;
  const [seller, category] = await Promise.all([
    prisma.sellerProfile.findFirst({ where: { id: sellerId, user: { role: "SELLER" } }, select: { id: true } }),
    prisma.category.findUnique({ where: { id: categoryId }, select: { id: true } }),
  ]);
  if (!seller || !category) return { error: "Choose an active seller and category." };
  const slug = `${data.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${crypto.randomUUID().slice(0, 8)}`;
  await prisma.product.create({ data: { ...data, sellerId, categoryId, slug } });
  revalidatePath("/admin"); revalidatePath("/seller"); revalidatePath("/products");
  return { success: "Product added." };
}

export async function updateAdminProductAction(productId: string, _: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await isAdmin())) return { error: "Admin access required." };
  const id = z.cuid().safeParse(productId);
  const parsed = adminProductSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!id.success || !parsed.success) return { error: parsed.success ? "Invalid product." : parsed.error.issues[0]?.message ?? "Check the product details." };
  const { sellerId, categoryId, ...data } = parsed.data;
  const [seller, category] = await Promise.all([
    prisma.sellerProfile.findFirst({ where: { id: sellerId, user: { role: "SELLER" } }, select: { id: true } }),
    prisma.category.findUnique({ where: { id: categoryId }, select: { id: true } }),
  ]);
  if (!seller || !category) return { error: "Choose an active seller and category." };
  const updated = await prisma.product.updateMany({ where: { id: id.data }, data: { ...data, sellerId, categoryId } });
  if (!updated.count) return { error: "Product not found." };
  revalidatePath("/admin"); revalidatePath("/seller"); revalidatePath("/products");
  return { success: "Product updated." };
}

export async function setAdminProductActiveAction(_: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await isAdmin())) return { error: "Admin access required." };
  const parsed = z.object({ productId: z.cuid(), active: z.enum(["true", "false"]) }).safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: "Invalid product update." };
  const updated = await prisma.product.updateMany({ where: { id: parsed.data.productId }, data: { isActive: parsed.data.active === "true" } });
  if (!updated.count) return { error: "Product not found." };
  revalidatePath("/admin"); revalidatePath("/seller"); revalidatePath("/products");
  return { success: parsed.data.active === "true" ? "Product restored." : "Product removed from the shop." };
}

export async function updateUserRoleAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await isAdmin();
  if (!admin) return { error: "Admin access required." };
  const parsed = z.object({ userId: z.cuid(), role: z.enum(["CUSTOMER", "SELLER", "ADMIN"]) }).safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: "Invalid user update." };
  const user = await prisma.user.findUnique({ where: { id: parsed.data.userId }, select: { id: true, role: true, name: true, email: true, sellerProfile: { select: { id: true } } } });
  if (!user) return { error: "User not found." };
  if (user.id === admin.user.id && parsed.data.role !== "ADMIN") return { error: "You can’t remove your own admin access." };
  if (parsed.data.role === "SELLER" && !user.sellerProfile) {
    const slug = `${user.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${crypto.randomUUID().slice(0, 8)}`;
    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { role: "SELLER" } }),
      prisma.sellerProfile.create({ data: { userId: user.id, shopName: `${user.name}'s shop`, slug } }),
    ]);
  } else if (parsed.data.role !== "SELLER" && user.sellerProfile) {
    const productCount = await prisma.product.count({ where: { sellerId: user.sellerProfile.id, isActive: true } });
    if (productCount) return { error: "Archive this seller’s products before changing their role." };
    await prisma.user.update({ where: { id: user.id }, data: { role: parsed.data.role } });
  } else await prisma.user.update({ where: { id: user.id }, data: { role: parsed.data.role } });
  revalidatePath("/admin");
  return { success: "User role updated." };
}

export async function deleteUserAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await isAdmin();
  if (!admin) return { error: "Admin access required." };
  const parsed = z.object({ userId: z.cuid() }).safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: "Invalid user." };
  if (parsed.data.userId === admin.user.id) return { error: "You can’t delete your own admin account." };
  const orderCount = await prisma.order.count({ where: { userId: parsed.data.userId } });
  if (orderCount) return { error: "This user has order history and cannot be deleted." };
  try {
    await prisma.user.delete({ where: { id: parsed.data.userId } });
  } catch {
    return { error: "This user has records that prevent deletion." };
  }
  revalidatePath("/admin");
  return { success: "User deleted." };
}

export async function updateSellerProfileAdminAction(_: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await isAdmin())) return { error: "Admin access required." };
  const parsed = z.object({ profileId: z.cuid(), shopName: z.string().trim().min(2).max(80), slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(90), bio: z.string().trim().max(1000) }).safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid seller profile." };
  try {
    await prisma.sellerProfile.update({ where: { id: parsed.data.profileId }, data: { shopName: parsed.data.shopName, slug: parsed.data.slug, bio: parsed.data.bio } });
  } catch { return { error: "Shop name or URL is already in use." }; }
  revalidatePath("/admin"); revalidatePath("/products");
  return { success: "Seller profile updated." };
}

export async function upsertCategoryAction(_: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await isAdmin())) return { error: "Admin access required." };
  const parsed = z.object({ id: z.string().optional(), name: z.string().trim().min(2).max(60), slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80) }).safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid category." };
  try {
    if (parsed.data.id) {
      const id = z.cuid().safeParse(parsed.data.id);
      if (!id.success) return { error: "Invalid category." };
      await prisma.category.update({ where: { id: id.data }, data: { name: parsed.data.name, slug: parsed.data.slug } });
    } else await prisma.category.create({ data: { name: parsed.data.name, slug: parsed.data.slug } });
  } catch { return { error: "That category name or slug is already in use." }; }
  revalidatePath("/admin"); revalidatePath("/products");
  return { success: "Category saved." };
}

export async function deleteCategoryAction(_: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await isAdmin())) return { error: "Admin access required." };
  const parsed = z.object({ categoryId: z.cuid() }).safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: "Invalid category." };
  try { await prisma.category.delete({ where: { id: parsed.data.categoryId } }); }
  catch { return { error: "A category with products cannot be deleted." }; }
  revalidatePath("/admin"); revalidatePath("/products");
  return { success: "Category deleted." };
}

export async function updateOrderStatusAdminAction(_: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await isAdmin())) return { error: "Admin access required." };
  const parsed = z.object({ orderId: z.cuid(), status: z.enum(["SHIPPED", "DELIVERED"]) }).safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: "Invalid order update." };
  const expected = parsed.data.status === "SHIPPED" ? "PAID" : "SHIPPED";
  const result = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: parsed.data.orderId }, select: { status: true } });
    if (!order || order.status !== expected) return false;
    await tx.order.update({ where: { id: parsed.data.orderId }, data: { status: parsed.data.status } });
    await tx.orderItem.updateMany({ where: { orderId: parsed.data.orderId }, data: { status: parsed.data.status } });
    return true;
  });
  if (!result) return { error: "Status can only move PAID → SHIPPED → DELIVERED." };
  revalidatePath("/admin"); revalidatePath("/account/orders");
  return { success: "Order status updated." };
}
