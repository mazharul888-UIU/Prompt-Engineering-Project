"use server";

import { hash } from "bcryptjs";
import { Role } from "@prisma/client";
import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { z } from "zod";
import { signIn } from "@/../auth";
import { prisma } from "@/lib/prisma";
import { headers } from "next/headers";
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
  role: z.enum([Role.CUSTOMER, Role.SELLER]),
  shopName: z.string().trim().max(80).optional(),
}).refine((data) => data.role !== Role.SELLER || Boolean(data.shopName && data.shopName.length >= 2), {
  path: ["shopName"],
  message: "Shop name must be at least 2 characters.",
});

function formValues(formData: FormData) {
  return Object.fromEntries(formData.entries());
}

export async function loginAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse(formValues(formData));
  if (!parsed.success) return { error: "Enter a valid email and password." };

  const requested = parsed.data.callbackUrl ?? "/account";
  const callbackUrl = requested.startsWith("/") && !requested.startsWith("//") ? requested : "/account";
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

  const portalPath = role === Role.SELLER ? "/seller" : "/account";
  try {
    await signIn("credentials", { email: user.email, password, redirectTo: portalPath });
  } catch (error) {
    if (error instanceof AuthError) return { error: "Account created. Please sign in." };
    throw error;
  }
  redirect(portalPath);
}
