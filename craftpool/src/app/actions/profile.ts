"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth, signOut } from "@/../auth";
import { prisma } from "@/lib/prisma";
import type { ActionState } from "./auth";

const profileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  avatarUrl: z.union([z.literal(""), z.url({ protocol: /^https?$/ })]).transform((value) => value || null),
});

const addressSchema = z.object({
  id: z.cuid().optional(),
  label: z.string().trim().min(1).max(40),
  recipient: z.string().trim().min(2).max(100),
  line1: z.string().trim().min(3).max(120),
  line2: z.string().trim().max(120).optional(),
  city: z.string().trim().min(2).max(80),
  region: z.string().trim().max(80).optional(),
  postalCode: z.string().trim().min(2).max(20),
  country: z.string().trim().min(2).max(80),
  isDefault: z.enum(["on"]).optional(),
});

const shopSchema = z.object({
  shopName: z.string().trim().min(2).max(80),
  bio: z.string().trim().max(1000),
});

function values(formData: FormData) {
  return Object.fromEntries(formData.entries());
}

export async function updateProfileAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in to update your profile." };
  const parsed = profileSchema.safeParse(values(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check your profile details." };

  await prisma.user.update({ where: { id: session.user.id }, data: parsed.data });
  revalidatePath("/account");
  revalidatePath("/account/profile");
  return { success: "Profile saved." };
}

export async function updateSellerShopAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "SELLER") return { error: "Seller access required." };
  const parsed = shopSchema.safeParse(values(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check your shop details." };
  const result = await prisma.sellerProfile.updateMany({ where: { userId: session.user.id }, data: parsed.data });
  if (!result.count) return { error: "Shop profile not found." };
  revalidatePath("/account/profile"); revalidatePath("/seller"); revalidatePath("/products");
  return { success: "Shop details saved." };
}

export async function saveAddressAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in to manage addresses." };
  const parsed = addressSchema.safeParse(values(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the address details." };

  const { id, isDefault, ...address } = parsed.data;
  const saved = await prisma.$transaction(async (tx) => {
    if (id) {
      const existing = await tx.address.findFirst({ where: { id, userId: session.user.id }, select: { _count: { select: { orders: true } } } });
      if (!existing) return "missing";
      if (existing._count.orders) return "locked";
    }
    const makeDefault = Boolean(isDefault) || (!id && (await tx.address.count({ where: { userId: session.user.id } })) === 0);
    if (makeDefault) await tx.address.updateMany({ where: { userId: session.user.id }, data: { isDefault: false } });
    if (id) {
      await tx.address.updateMany({ where: { id, userId: session.user.id }, data: { ...address, isDefault: makeDefault } });
    } else {
      await tx.address.create({ data: { ...address, line2: address.line2 || null, region: address.region || null, isDefault: makeDefault, userId: session.user.id } });
    }
    return "saved";
  });
  if (saved === "missing") return { error: "Address not found. Refresh and try again." };
  if (saved === "locked") return { error: "This address belongs to an order. Add a new address for future deliveries." };
  revalidatePath("/account");
  revalidatePath("/account/profile");
  return { success: "Address saved." };
}

export async function deleteAddressAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in to manage addresses." };
  const parsed = z.object({ id: z.cuid() }).safeParse(values(formData));
  if (!parsed.success) return { error: "Invalid address." };
  const address = await prisma.address.findFirst({ where: { id: parsed.data.id, userId: session.user.id }, select: { isDefault: true, _count: { select: { orders: true } } } });
  if (!address) return { error: "Address not found." };
  if (address._count.orders) return { error: "This address is linked to an order and cannot be removed." };
  const removed = await prisma.$transaction(async (tx) => {
    const result = await tx.address.deleteMany({ where: { id: parsed.data.id, userId: session.user.id, orders: { none: {} } } });
    if (!result.count) return false;
    if (address.isDefault) {
      const next = await tx.address.findFirst({ where: { userId: session.user.id }, orderBy: { createdAt: "desc" }, select: { id: true } });
      if (next) await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
    }
    return true;
  });
  if (!removed) return { error: "Address could not be removed." };
  revalidatePath("/account");
  revalidatePath("/account/profile");
  return { success: "Address removed." };
}

export async function logoutAction(): Promise<void> {
  if (!(await auth())?.user?.id) redirect("/login");
  await signOut({ redirectTo: "/" });
}
