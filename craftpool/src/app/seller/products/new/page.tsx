import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/../auth";
import { getCurrentSeller } from "@/lib/seller";
import { prisma } from "@/lib/prisma";
import { ProductEditor } from "@/components/seller/product-editor";
import { SiteNav } from "@/components/store/site-nav";
import { SiteFooter } from "@/components/store/site-footer";

export default async function NewSellerProductPage() {
  const access = await getCurrentSeller();
  if (!access) redirect((await auth())?.user?.role === "ADMIN" ? "/admin" : "/account");
  const categories = await prisma.category.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });

  return <><SiteNav /><main className="store-wrap seller-product-page">
    <Link className="profile-back-link" href="/seller#products">← Back to products</Link>
    <header className="seller-product-page-heading"><p className="store-eyebrow">YOUR SHOP</p><h1>Add a product</h1><p>Fill in the details below. You can change the product or its stock at any time.</p></header>
    <div className="seller-product-page-layout"><div><ProductEditor categories={categories} /><Link className="seller-form-cancel" href="/seller#products">Cancel and return to products</Link></div>
      <aside className="seller-product-help"><h2>Before you publish</h2><ul><li>Choose a clear name and category.</li><li>Describe the material, size, and care.</li><li>Enter the number ready to sell.</li><li>Add photos that show the item clearly.</li></ul></aside></div>
  </main><SiteFooter /></>;
}
