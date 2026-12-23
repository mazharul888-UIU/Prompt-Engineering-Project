import Image from "next/image";
import Link from "next/link";
import { ProductVisibilityButton, SellerStockForm } from "@/components/seller/seller-actions";

type Product = { id: string; title: string; slug: string; price: number; stock: number; isActive: boolean; images: string[]; category: { name: string } };

export function SellerProductList({ products, filtered = false }: { products: Product[]; filtered?: boolean }) {
  if (!products.length) return <div className="seller-products-empty"><h3>{filtered ? "No matching products" : "No listings here yet"}</h3><p>{filtered ? "Try a different name or status." : "Add your first product to start filling your shop."}</p><Link className="seller-button" href={filtered ? "/seller#products" : "/seller/products/new"}>{filtered ? "Clear filters" : "Add a product"}</Link></div>;
  return <div className="seller-product-grid">{products.map((product) => <article className="seller-product-card" key={product.id}>
    <div className="seller-product-card-image"><Image src={product.images[0] || "/file.svg"} alt={product.title} fill sizes="(max-width: 700px) 100vw, 180px" unoptimized /></div>
    <div className="seller-product-card-content"><div className="seller-product-title-row"><div><p className="seller-product-category">{product.category.name}</p><h3>{product.title}</h3></div><span className={`seller-listing-status ${!product.isActive ? "is-removed" : product.stock === 0 ? "is-sold-out" : "is-live"}`}>{!product.isActive ? "Removed" : product.stock === 0 ? "Sold out" : "Live"}</span></div>
      <p className="seller-product-price">${product.price.toFixed(2)} <span>per item</span></p>
      <SellerStockForm key={`${product.id}-${product.stock}`} productId={product.id} stock={product.stock} />
      <div className="seller-product-actions"><Link className="seller-button seller-button-small" href={`/seller/products/${product.id}/edit`}>Edit details</Link>{product.isActive && <Link className="seller-text-link" href={`/products/${product.slug}`}>View in shop ↗</Link>}<ProductVisibilityButton productId={product.id} active={product.isActive} /></div>
    </div>
  </article>)}</div>;
}
