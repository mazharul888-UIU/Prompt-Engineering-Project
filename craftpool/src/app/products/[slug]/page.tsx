import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { getProductBySlug } from "@/lib/catalog";
import { ProductGallery } from "@/components/store/product-gallery";
import { AddToCartButton } from "@/components/store/add-to-cart-button";
import { SiteNav } from "@/components/store/site-nav";
import { SiteFooter } from "@/components/store/site-footer";
import { startProductConversationAction } from "@/app/actions/chat";
import { ReviewForm } from "@/components/store/review-form";

export const revalidate = 60;

type Props = { params: Promise<{ slug: string }> };
const slugSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(120);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!slugSchema.safeParse(slug).success) return { title: "Find not found", robots: { index: false, follow: false } };
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Find not found", robots: { index: false, follow: false } };
  const description = product.description.slice(0, 160);
  return { title: product.title, description, alternates: { canonical: `/products/${product.slug}` }, openGraph: { type: "website", title: product.title, description, ...(product.images[0] ? { images: [product.images[0]] } : {}) } };
}

export default async function ProductDetailPage({ params }: Props) {
  const { slug } = await params;
  if (!slugSchema.safeParse(slug).success) notFound();
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const inStock = product.stock > 0;
  return <><SiteNav /><main className="store-wrap detail-page">
    <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><Link href={`/products?category=${product.category.slug}`}>{product.category.name}</Link><span>/</span><span>{product.title}</span></nav>
    <div className="detail-layout">
      <ProductGallery images={product.images} title={product.title} />
      <section className="product-detail-copy"><p className="store-eyebrow">{product.category.name.toUpperCase()}</p><h1>{product.title}</h1>
        <p className="detail-maker">Handmade by <span>{product.seller.shopName}</span></p>
        <div className="detail-rating"><span aria-label={`${product.avgRating.toFixed(1)} out of 5 stars`}>★ {product.avgRating.toFixed(1)}</span><a href="#reviews">{product._count.reviews} reviews</a></div>
        <p className="detail-price">${Number(product.price).toFixed(2)}</p>
        <p className={inStock ? "stock-status" : "stock-status out-of-stock"}><span />{inStock ? `${product.stock} in stock` : "Currently out of stock"}</p>
        <p className="detail-description">{product.description}</p>
        <AddToCartButton productId={product.id} slug={product.slug} stock={product.stock} />
        <form action={startProductConversationAction} className="message-seller-form"><input type="hidden" name="productId" value={product.id} /><button className="store-button store-button-secondary">Message seller</button></form>
        <div className="maker-note"><span>✳</span><div><strong>A little good for independent makers</strong><p>Every purchase supports a small creative business.</p></div></div>
      </section>
    </div>
    <section className="review-section" id="reviews"><div className="review-heading"><div><p className="store-eyebrow">KIND WORDS</p><h2>Customer <em>reviews</em></h2></div><span>★ {product.avgRating.toFixed(1)} · {product._count.reviews} reviews</span></div>
      {product.reviews.length ? <div className="review-list">{product.reviews.map((review) => <article className="review-card" key={review.id}><div className="review-card-top"><strong>{review.user.name}</strong><span>{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</span></div><time dateTime={review.createdAt.toISOString()}>{review.createdAt.toLocaleDateString("en", { year: "numeric", month: "long", day: "numeric" })}</time>{review.body && <p>{review.body}</p>}</article>)}</div> : <p className="no-reviews">No reviews yet. Be the first to share what you think.</p>}
      <div className="review-form-panel"><h3>Share your experience</h3><p>Reviews are available to customers after purchase.</p><ReviewForm productId={product.id} /></div>
    </section>
  </main><SiteFooter /></>;
}
