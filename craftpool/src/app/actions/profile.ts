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

export async function saveAddressAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in to manage addresses." };
  const parsed = addressSchema.safeParse(values(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the address details." };

  const { id, isDefault, ...address } = parsed.data;
  await prisma.$transaction(async (tx) => {
    if (isDefault) await tx.address.updateMany({ where: { userId: session.user.id }, data: { isDefault: false } });
    if (id) {
      await tx.address.updateMany({ where: { id, userId: session.user.id }, data: { ...address, isDefault: Boolean(isDefault) } });
    } else {
      await tx.address.create({ data: { ...address, line2: address.line2 || null, region: address.region || null, isDefault: Boolean(isDefault), userId: session.user.id } });
    }
  });
  revalidatePath("/account");
  revalidatePath("/account/profile");
  return { success: "Address saved." };
}

export async function deleteAddressAction(formData: FormData): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;
  const parsed = z.object({ id: z.cuid() }).safeParse(values(formData));
  if (!parsed.success) return;
  await prisma.address.deleteMany({ where: { id: parsed.data.id, userId: session.user.id } });
  revalidatePath("/account");
  revalidatePath("/account/profile");
}

export async function logoutAction(): Promise<void> {
  if (!(await auth())?.user?.id) redirect("/login");
  await signOut({ redirectTo: "/" });
}
