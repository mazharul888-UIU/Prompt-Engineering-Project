import Image from "next/image";
import Link from "next/link";

type ProductCardData = {
  title: string; slug: string; price: { toString(): string }; images: string[];
  avgRating: number; stock: number; seller: { shopName: string }; category: { name: string };
};

export function ProductCard({ product, showAction = false }: { product: ProductCardData; showAction?: boolean }) {
  const image = product.images[0] || "/file.svg";
  return <article className="catalog-card">
    <Link href={`/products/${product.slug}`} className="catalog-card-image">
      <Image src={image} alt={product.title} fill sizes="(max-width: 600px) 90vw, (max-width: 950px) 45vw, 28vw" unoptimized />
      {product.stock < 1 && <span className="catalog-badge sold-out">Sold out</span>}
    </Link>
    <div className="catalog-card-copy"><p className="catalog-card-maker">{product.seller.shopName} <span>· {product.category.name}</span></p>
      <Link href={`/products/${product.slug}`} className="catalog-card-title">{product.title}</Link>
      <div className="catalog-card-bottom"><strong>${Number(product.price).toFixed(2)}</strong><span>{product.avgRating > 0 ? `★ ${product.avgRating.toFixed(1)}` : "New arrival"}</span></div>
      {showAction && <Link href={`/products/${product.slug}`} className="catalog-card-action">View product <span aria-hidden="true">↗</span></Link>}
    </div>
  </article>;
}

export function ProductGrid({ products, showAction = false }: { products: ProductCardData[]; showAction?: boolean }) {
  if (products.length === 0) return <div className="empty-results"><span>✳</span><h2>No little treasures found.</h2><p>Try widening your filters or search for something else.</p><Link href="/products" className="store-button">Clear filters</Link></div>;
  return <div className="catalog-grid">{products.map((product) => <ProductCard key={product.slug} product={product} showAction={showAction} />)}</div>;
}
