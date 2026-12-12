"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useCart } from "./cart-provider";

export function CartPageClient() {
  const { items, subtotal, ready, authenticated, setQuantity, removeItem } = useCart();
  const [error, setError] = useState("");
  if (!ready) return <div className="cart-page-loading" aria-busy="true"><div className="skeleton-line skeleton-title"/><div className="skeleton-image cart-page-skeleton"/></div>;
  if (!items.length) return <div className="cart-empty"><span>✳</span><h2>Your bag is taking a little breather.</h2><p>Browse the little things made with lots of care.</p><Link className="store-button" href="/products">Find something lovely</Link></div>;

  return <div className="cart-page-layout"><section className="cart-page-items" aria-label="Items in your cart">
    {items.map((item) => <article className="cart-page-line" key={item.productId}>
      <Link className="cart-page-image" href={`/products/${item.slug}`}><Image src={item.images[0] || "/file.svg"} alt={item.title} fill sizes="120px" unoptimized /></Link>
      <div className="cart-page-line-main"><Link className="cart-page-product-title" href={`/products/${item.slug}`}>{item.title}</Link><p>${item.price.toFixed(2)} each · {item.stock} available</p>
        <div className="cart-page-line-controls"><div className="quantity-control"><button aria-label={`Decrease ${item.title} quantity`} disabled={item.quantity <= 1} onClick={async () => { const result = await setQuantity(item.productId, item.quantity - 1); setError(result.error ?? ""); }}>−</button><span>{item.quantity}</span><button aria-label={`Increase ${item.title} quantity`} disabled={item.quantity >= Math.min(item.stock, 99)} onClick={async () => { const result = await setQuantity(item.productId, item.quantity + 1); setError(result.error ?? ""); }}>+</button></div><button className="remove-line" onClick={() => void removeItem(item.productId)}>Remove</button></div>
      </div><strong className="cart-page-line-price">${(item.price * item.quantity).toFixed(2)}</strong>
    </article>)}
    {error && <p className="cart-error" role="alert">{error}</p>}
  </section>
  <aside className="cart-summary"><p className="store-eyebrow">A LITTLE SUMMARY</p><h2>Order total</h2><div><span>Subtotal</span><strong>${subtotal.toFixed(2)}</strong></div><div><span>Shipping</span><span>Calculated at checkout</span></div><p>Taxes and shipping are calculated when you check out.</p>
    {authenticated ? <Link className="store-button" href="/checkout">Continue to checkout</Link> : <Link className="store-button" href="/login?callbackUrl=/checkout">Sign in to checkout</Link>}
    <Link className="continue-shopping" href="/products">← Keep browsing</Link>
  </aside></div>;
}
