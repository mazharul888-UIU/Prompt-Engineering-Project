import { unstable_cache } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const PAGE_SIZE = 12;
export type CatalogFilters = {
  q: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  sort: "newest" | "price-asc" | "price-desc" | "rating";
  page: number;
};

export const getCategories = unstable_cache(
  () => prisma.category.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, slug: true } }),
  ["catalog-categories"], { revalidate: 60, tags: ["categories"] },
);

export const getFeaturedProducts = unstable_cache(
  () => prisma.product.findMany({
    where: { isActive: true },
    take: 6,
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    select: { id: true, title: true, slug: true, price: true, images: true, avgRating: true, stock: true, seller: { select: { shopName: true } }, category: { select: { name: true } } },
  }),
  ["catalog-featured"], { revalidate: 60, tags: ["products"] },
);

export const getFeaturedGroupDeals = unstable_cache(
  () => prisma.groupDeal.findMany({
    where: { status: "ACTIVE", deadline: { gt: new Date() } },
    take: 3,
    orderBy: [{ deadline: "asc" }, { createdAt: "desc" }],
    select: {
      id: true, status: true, deadline: true, tiers: true, finalParticipantCount: true, finalDiscountPercent: true,
      product: { select: { title: true, slug: true, price: true, images: true, seller: { select: { shopName: true } } } },
      _count: { select: { members: true } },
    },
  }),
  ["catalog-group-deals"], { revalidate: 60, tags: ["group-deals"] },
);

const orderBy: Record<CatalogFilters["sort"], Prisma.ProductOrderByWithRelationInput[]> = {
  newest: [{ createdAt: "desc" }, { id: "asc" }],
  "price-asc": [{ price: "asc" }, { id: "asc" }],
  "price-desc": [{ price: "desc" }, { id: "asc" }],
  rating: [{ avgRating: "desc" }, { createdAt: "desc" }],
};

export const getProducts = unstable_cache(
  async (filters: CatalogFilters) => {
    const where: Prisma.ProductWhereInput = {
      isActive: true,
      ...(filters.q ? { title: { contains: filters.q, mode: "insensitive" } } : {}),
      ...(filters.category ? { category: { slug: filters.category } } : {}),
      ...(filters.minPrice !== undefined || filters.maxPrice !== undefined ? {
        price: { ...(filters.minPrice !== undefined ? { gte: filters.minPrice } : {}), ...(filters.maxPrice !== undefined ? { lte: filters.maxPrice } : {}) },
      } : {}),
      ...(filters.minRating !== undefined ? { avgRating: { gte: filters.minRating } } : {}),
    };
    const [total, categories,] = await Promise.all([
      prisma.product.count({ where }),
      getCategories(),
    ]);
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const page = Math.min(filters.page, totalPages);
    const products = await prisma.product.findMany({
      where,
      orderBy: orderBy[filters.sort],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: { id: true, title: true, slug: true, price: true, images: true, avgRating: true, stock: true, seller: { select: { shopName: true } }, category: { select: { name: true } } },
    });
    return { products, total, totalPages, page, categories };
  },
  ["catalog-product-search"], { revalidate: 60, tags: ["products"] },
);

export const getProductBySlug = unstable_cache(
  (slug: string) => prisma.product.findUnique({
    where: { slug, isActive: true },
    select: {
      id: true, title: true, slug: true, description: true, price: true, stock: true, images: true, avgRating: true,
      seller: { select: { shopName: true, slug: true, bio: true } },
      category: { select: { name: true, slug: true } },
      reviews: { orderBy: { createdAt: "desc" }, take: 20, select: { id: true, rating: true, body: true, createdAt: true, user: { select: { name: true, avatarUrl: true } } } },
      _count: { select: { reviews: true } },
    },
  }),
  ["catalog-product-detail"], { revalidate: 60, tags: ["products", "reviews"] },
);
