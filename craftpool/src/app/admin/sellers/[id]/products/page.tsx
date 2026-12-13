import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/../auth";
import { prisma } from "@/lib/prisma";
import { ProductEditor } from "@/components/seller/product-editor";
import { AdminProductVisibility } from "@/components/admin/admin-product-visibility";
import { SiteNav } from "@/components/store/site-nav";
import { SiteFooter } from "@/components/store/site-footer";

const PAGE_SIZE = 10;
const pageSchema = z.string().regex(/^\d{1,6}$/).catch("1").default("1");

export default async function AdminSellerProductsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ page?: string }> }) {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") redirect("/account");
  const { id } = await params;
  if (!z.cuid().safeParse(id).success) notFound();
  const seller = await prisma.sellerProfile.findUnique({ where: { id }, select: { id: true, shopName: true, user: { select: { role: true } } } });
  if (!seller) notFound();
  const requested = Math.max(1, Number(pageSchema.parse((await searchParams).page)));
  const [count, categories] = await Promise.all([
    prisma.product.count({ where: { sellerId: id } }),
    prisma.category.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const page = Math.min(requested, totalPages);
  const products = await prisma.product.findMany({ where: { sellerId: id }, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE,
    select: { id: true, title: true, slug: true, description: true, price: true, stock: true, isActive: true, categoryId: true, images: true, category: { select: { name: true } } },
  });
  const sellerOption = [{ id: seller.id, shopName: seller.shopName }];

  return <><SiteNav /><main className="store-wrap dashboard-page admin-page">
    <Link className="profile-back-link" href="/admin#sellers">← Back to sellers</Link>
    <header className="dashboard-heading"><div><p className="store-eyebrow">PRODUCT MANAGEMENT</p><h1>{seller.shopName}</h1><p>Manage this shop’s products, prices, and available stock.</p></div><Link className="seller-button" href="#new-product">Add a product</Link></header>
    <section className="dashboard-section"><div className="dashboard-section-heading"><div><p className="store-eyebrow">LISTINGS</p><h2>Products</h2></div><span>{count} products</span></div>
      {!products.length ? <p className="dashboard-empty">No products yet. Add the first one below.</p> : <div className="seller-product-grid">{products.map((product) => <article className="seller-product-card admin-product-card" key={product.id}>
        <div className="seller-product-card-content"><p className="seller-product-category">{product.category.name}</p><h3>{product.title}</h3><div className="seller-product-metrics"><span><small>Price</small><strong>${Number(product.price).toFixed(2)}</strong></span><span><small>Available stock</small><strong>{product.stock}</strong></span></div><span className={`order-status ${product.isActive ? "status-paid" : "status-cancelled"}`}>{product.isActive ? "Live" : "Removed"}</span>
          <details className="seller-edit-details"><summary>Edit product or stock</summary><ProductEditor mode="admin" sellers={sellerOption} categories={categories} product={{ id: product.id, sellerId: seller.id, title: product.title, description: product.description, price: Number(product.price), stock: product.stock, categoryId: product.categoryId, images: product.images }} /></details>
          <AdminProductVisibility productId={product.id} active={product.isActive} />
        </div></article>)}</div>}
      {totalPages > 1 && <nav className="pagination" aria-label="Product pages">{page > 1 ? <Link href={`?page=${page - 1}`}>← Previous</Link> : <span className="disabled-page">← Previous</span>}<span>{page} / {totalPages}</span>{page < totalPages ? <Link href={`?page=${page + 1}`}>Next →</Link> : <span className="disabled-page">Next →</span>}</nav>}
    </section>
    <section className="dashboard-section" id="new-product"><div className="dashboard-section-heading"><div><p className="store-eyebrow">NEW LISTING</p><h2>Add a product</h2></div></div>
      {seller.user.role !== "SELLER" ? <p className="form-error">This account is not an active seller. Change its role before adding products.</p> : !categories.length ? <p>Create a category in the admin dashboard first.</p> : <ProductEditor mode="admin" sellers={sellerOption} categories={categories} />}
    </section>
  </main><SiteFooter /></>;
}
