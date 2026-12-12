import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function siteUrl() {
  return new URL(process.env.AUTH_URL ?? (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000"));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const [products, categories, deals] = await Promise.all([
    prisma.product.findMany({ where: { isActive: true }, orderBy: { updatedAt: "desc" }, take: 49_000, select: { slug: true, updatedAt: true } }),
    prisma.category.findMany({ orderBy: { createdAt: "desc" }, take: 500, select: { slug: true, createdAt: true } }),
    prisma.groupDeal.findMany({ where: { status: "ACTIVE", deadline: { gt: new Date() } }, orderBy: { updatedAt: "desc" }, take: 500, select: { id: true, updatedAt: true } }),
  ]);
  return [
    { url: base.toString(), lastModified: new Date(), changeFrequency: "daily", priority: 1 },
    { url: new URL("/products", base).toString(), changeFrequency: "daily", priority: .8 },
    { url: new URL("/group-deals", base).toString(), changeFrequency: "hourly", priority: .8 },
    ...categories.map((category) => ({ url: new URL(`/products?category=${encodeURIComponent(category.slug)}`, base).toString(), lastModified: category.createdAt, changeFrequency: "weekly" as const, priority: .6 })),
    ...products.map((product) => ({ url: new URL(`/products/${product.slug}`, base).toString(), lastModified: product.updatedAt, changeFrequency: "weekly" as const, priority: .7 })),
    ...deals.map((deal) => ({ url: new URL(`/group-deals/${deal.id}`, base).toString(), lastModified: deal.updatedAt, changeFrequency: "hourly" as const, priority: .7 })),
  ];
}
