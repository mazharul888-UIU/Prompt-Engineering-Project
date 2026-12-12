import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/../auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const idsSchema = z.array(z.cuid()).max(50);

export async function GET(request: NextRequest) {
  const session = await auth();
  if (session?.user?.id) {
    const cart = await prisma.cart.findUnique({
      where: { userId: session.user.id },
      select: { items: { orderBy: { id: "asc" }, select: { quantity: true, product: { select: { id: true, title: true, slug: true, price: true, images: true, stock: true } } } } },
    });
    return NextResponse.json({ authenticated: true, items: (cart?.items ?? []).map(({ product, quantity }) => ({
      productId: product.id, title: product.title, slug: product.slug, price: Number(product.price), images: product.images, stock: product.stock, quantity,
    })) }, { headers: { "Cache-Control": "private, no-store" } });
  }

  const rawIds = request.nextUrl.searchParams.get("ids");
  if (!rawIds) return NextResponse.json({ authenticated: false, products: [] }, { headers: { "Cache-Control": "private, no-store" } });
  const parsed = idsSchema.safeParse(rawIds.split(",").filter(Boolean));
  if (!parsed.success) return NextResponse.json({ error: "Invalid product IDs." }, { status: 400 });
  const products = await prisma.product.findMany({
    where: { id: { in: parsed.data }, isActive: true },
    select: { id: true, title: true, slug: true, price: true, images: true, stock: true },
  });
  return NextResponse.json({ authenticated: false, products: products.map(({ id, ...product }) => ({ ...product, productId: id, price: Number(product.price) })) }, { headers: { "Cache-Control": "private, no-store" } });
}
