"use server";

import { hash } from "bcryptjs";
import { Role } from "@prisma/client";
import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { z } from "zod";
import { signIn } from "@/../auth";
import { prisma } from "@/lib/prisma";
import { headers } from "next/headers";
import { timingSafeEqual } from "node:crypto";
import { clientAddress, consumeRateLimit } from "@/lib/rate-limit";

export type ActionState = { error?: string; success?: string };

const loginSchema = z.object({
  email: z.email().transform((value) => value.toLowerCase().trim()),
  password: z.string().min(8).max(128),
  callbackUrl: z.string().max(500).optional(),
});

const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.email().transform((value) => value.toLowerCase().trim()),
  password: z.string().min(8).max(128),
  confirmPassword: z.string().min(8).max(128),
  role: z.enum([Role.CUSTOMER, Role.SELLER]),
  shopName: z.string().trim().max(80).optional(),
  callbackUrl: z.string().max(500).optional(),
}).refine((data) => data.role !== Role.SELLER || Boolean(data.shopName && data.shopName.length >= 2), {
  path: ["shopName"],
  message: "Shop name must be at least 2 characters.",
}).refine((data) => data.password === data.confirmPassword, {
  path: ["confirmPassword"],
  message: "Passwords do not match.",
});

const bootstrapAdminSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.email().transform((value) => value.toLowerCase().trim()),
  password: z.string().min(12).max(128),
  setupCode: z.string().trim().min(1).max(200),
});

export async function bootstrapAdminAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const ip = clientAddress(await headers());
  const rate = await consumeRateLimit("auth-register-ip", ip);
  if (!rate.success) return { error: "Too many setup attempts. Try again later." };
  const parsed = bootstrapAdminSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the setup form." };
  const expectedCode = process.env.ADMIN_BOOTSTRAP_SECRET;
  if (!expectedCode) return { error: "Admin setup is not configured yet." };
  const provided = Buffer.from(parsed.data.setupCode);
  const expected = Buffer.from(expectedCode);
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) return { error: "Setup code is incorrect." };

  const passwordHash = await hash(parsed.data.password, 12);
  try {
    await prisma.$transaction(async (tx) => {
      if (await tx.user.count({ where: { role: Role.ADMIN } })) throw new Error("ADMIN_EXISTS");
      await tx.user.create({ data: { name: parsed.data.name, email: parsed.data.email, passwordHash, role: Role.ADMIN } });
    }, { isolationLevel: "Serializable" });
  } catch {
    return { error: "An admin already exists, or this email is already registered." };
  }
  return { success: "Admin account created. Sign in to open the admin portal and answer support messages." };
}

function formValues(formData: FormData) {
  return Object.fromEntries(formData.entries());
}

function localPath(value?: string) {
  const path = value?.trim();
  return path?.startsWith("/") && !path.startsWith("//") && !path.includes("\\") ? path : null;
}

export async function loginAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse(formValues(formData));
  if (!parsed.success) return { error: "Enter a valid email and password." };

  const requested = localPath(parsed.data.callbackUrl);
  const account = await prisma.user.findUnique({ where: { email: parsed.data.email }, select: { role: true } });
  const portalUrl = account?.role === Role.ADMIN ? "/admin" : account?.role === Role.SELLER ? "/seller" : "/account";
  const callbackUrl = requested && requested !== "/account" ? requested : portalUrl;
  try {
    await signIn("credentials", { ...parsed.data, redirectTo: callbackUrl });
  } catch (error) {
    if (error instanceof AuthError) return { error: "Email or password is incorrect." };
    throw error;
  }
  return {};
}

export async function registerAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const ip = clientAddress(await headers());
  if (!(await consumeRateLimit("auth-register-ip", ip)).success) return { error: "Too many sign-up attempts. Try again later." };
  const parsed = registerSchema.safeParse(formValues(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check your information." };

  const { name, email, password, role, shopName } = parsed.data;
  if (!(await consumeRateLimit("auth-register-email", email)).success) return { error: "Too many sign-up attempts for this email. Try again later." };
  if (await prisma.user.findUnique({ where: { email }, select: { id: true } })) return { error: "An account with this email already exists." };

  const passwordHash = await hash(password, 12);
  let user;
  try {
    user = await prisma.user.create({
      data: {
        name, email, passwordHash, role,
        ...(role === Role.SELLER && shopName ? { sellerProfile: { create: { shopName, slug: `${shopName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${crypto.randomUUID().slice(0, 8)}` } } } : {}),
      },
      select: { id: true, email: true },
    });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") return { error: "An account with this email already exists." };
    return { error: "Could not create your account. Please try again." };
  }

  const requested = localPath(parsed.data.callbackUrl);
  const customerReturn = requested && !/^\/(admin|seller)(\/|$)/.test(requested) ? requested : null;
  const portalPath = role === Role.SELLER ? "/seller" : customerReturn ?? "/account";
  try {
    await signIn("credentials", { email: user.email, password, redirectTo: portalPath });
  } catch (error) {
    if (error instanceof AuthError) return { error: "Account created. Please sign in." };
    throw error;
  }
  redirect(portalPath);
}
