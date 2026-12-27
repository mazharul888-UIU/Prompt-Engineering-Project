"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { useCart } from "./cart-provider";

export function CartDrawer() {
  const { items, count, subtotal, ready, setQuantity, removeItem } = useCart();
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="cart-trigger" aria-label={`Open cart, ${count} items`} onClick={() => setOpen(true)}><ShoppingBag size={18} aria-hidden="true" /><span className="craft-nav-label">Bag</span><b>{ready ? count : "…"}</b></button>
    {open && <div className="cart-drawer-root">
      <button className="cart-drawer-backdrop" aria-label="Close cart" onClick={() => setOpen(false)} />
      <aside className="cart-drawer" role="dialog" aria-modal="true" aria-label="Your shopping bag">
        <header className="cart-drawer-header"><div><p className="store-eyebrow">YOUR GOOD FINDS</p><h2>Your bag <span>({count})</span></h2></div><button aria-label="Close cart" onClick={() => setOpen(false)}>×</button></header>
        {!ready ? <p className="cart-drawer-empty">Loading your bag…</p> : !items.length ? <div className="cart-drawer-empty"><p>Your bag is waiting for something lovely.</p><Link className="store-button" href="/products" onClick={() => setOpen(false)}>Find a good thing</Link></div> : <>
          <div className="cart-drawer-items">{items.map((item) => <article className="drawer-line" key={item.productId}>
            <Link className="drawer-line-image" href={`/products/${item.slug}`} onClick={() => setOpen(false)}><Image src={item.images[0] || "/file.svg"} alt={item.title} fill sizes="70px" unoptimized /></Link>
            <div className="drawer-line-main"><Link href={`/products/${item.slug}`} onClick={() => setOpen(false)}>{item.title}</Link><strong>${(item.price * item.quantity).toFixed(2)}</strong>
              <div className="quantity-control"><button aria-label={`Decrease ${item.title} quantity`} disabled={item.quantity <= 1} onClick={() => void setQuantity(item.productId, item.quantity - 1)}>−</button><span>{item.quantity}</span><button aria-label={`Increase ${item.title} quantity`} disabled={item.quantity >= Math.min(item.stock, 99)} onClick={() => void setQuantity(item.productId, item.quantity + 1)}>+</button><button className="remove-line" onClick={() => void removeItem(item.productId)}>Remove</button></div>
            </div>
          </article>)}</div>
          <footer className="cart-drawer-footer"><div><span>Subtotal</span><strong>${subtotal.toFixed(2)}</strong></div><p>Shipping and taxes are calculated at checkout.</p><Link href="/cart" className="store-button" onClick={() => setOpen(false)}>View cart <span>→</span></Link></footer>
        </>}
      </aside>
    </div>}
  </>;
}
