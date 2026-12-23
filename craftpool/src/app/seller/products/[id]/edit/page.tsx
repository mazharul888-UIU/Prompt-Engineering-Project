import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/../auth";
import { getCurrentSeller } from "@/lib/seller";
import { prisma } from "@/lib/prisma";
import { ProductEditor } from "@/components/seller/product-editor";
import { SiteNav } from "@/components/store/site-nav";
import { SiteFooter } from "@/components/store/site-footer";

export default async function EditSellerProductPage({ params }: { params: Promise<{ id: string }> }) {
  const access = await getCurrentSeller();
  if (!access) redirect((await auth())?.user?.role === "ADMIN" ? "/admin" : "/account");
  const { id } = await params;
  if (!z.cuid().safeParse(id).success) notFound();
  const [product, categories] = await Promise.all([
    prisma.product.findFirst({ where: { id, sellerId: access.seller.id }, select: { id: true, title: true, description: true, price: true, stock: true, categoryId: true, images: true, isActive: true } }),
    prisma.category.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  if (!product) notFound();

  return <><SiteNav /><main className="store-wrap seller-product-page">
    <Link className="profile-back-link" href="/seller#products">← Back to products</Link>
    <header className="seller-product-page-heading"><p className="store-eyebrow">YOUR SHOP</p><h1>Edit product</h1><p>{product.title}</p></header>
    {!product.isActive && <p className="seller-product-archive-note">This listing is removed from the shop. Saving changes will keep it removed until you restore it from your dashboard.</p>}
    <div className="seller-product-page-layout"><div><ProductEditor categories={categories} product={{ ...product, price: Number(product.price) }} /><Link className="seller-form-cancel" href="/seller#products">Back to products</Link></div>
      <aside className="seller-product-help"><h2>Quick stock changes</h2><p>For a stock-only update, use the quick control on your dashboard. Save this form when you want to change the description, price, category, or photos.</p></aside></div>
  </main><SiteFooter /></>;
}
