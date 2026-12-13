import Image from "next/image";
import { ProductEditor } from "@/components/seller/product-editor";
import { ProductVisibilityButton } from "@/components/seller/seller-actions";

type Category = { id: string; name: string };
type Product = { id: string; title: string; slug: string; description: string; price: number; stock: number; isActive: boolean; categoryId: string; images: string[]; category: { name: string } };

export function SellerProductList({ categories, products }: { categories: Category[]; products: Product[] }) {
  if (!products.length) return <p className="dashboard-empty">Your shop is ready for its first handmade find. Add your first product below.</p>;
  return <div className="seller-product-grid">{products.map((product) => <article className="seller-product-card" key={product.id}>
    <div className="seller-product-card-image"><Image src={product.images[0] || "/file.svg"} alt={product.title} fill sizes="(max-width: 700px) 100vw, 220px" unoptimized /><span className={`order-status ${product.isActive ? "status-paid" : "status-cancelled"}`}>{product.isActive ? "Live" : "Removed"}</span></div>
    <div className="seller-product-card-content"><p className="seller-product-category">{product.category.name}</p><h3>{product.title}</h3><div className="seller-product-metrics"><span><small>Price</small><strong>${product.price.toFixed(2)}</strong></span><span><small>Available stock</small><strong>{product.stock} <em>{product.stock === 1 ? "item" : "items"}</em></strong></span></div>
      <details className="seller-edit-details"><summary>Edit product or stock</summary><ProductEditor categories={categories} product={{ id: product.id, title: product.title, description: product.description, price: product.price, stock: product.stock, categoryId: product.categoryId, images: product.images }} /></details>
      <ProductVisibilityButton productId={product.id} active={product.isActive} />
    </div>
  </article>)}</div>;
}
