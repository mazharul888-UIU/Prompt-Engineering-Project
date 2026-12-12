"use client";

import { useState } from "react";
import Link from "next/link";
import { useCart } from "./cart-provider";

export function AddToCartButton({ productId, slug, stock }: { productId: string; slug: string; stock: number }) {
  const { addItem, ready } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit() {
    setPending(true); setError(""); setMessage("");
    const result = await addItem(productId, quantity);
    if (result.error) setError(result.error); else setMessage(result.success ?? "Added to your cart.");
    setPending(false);
  }

  if (stock < 1) return <button className="store-button" disabled>Currently out of stock</button>;
  return <div className="cart-action-wrap"><div className="cart-action">
    <label className="visually-hidden" htmlFor="product-quantity">Quantity</label>
    <input id="product-quantity" type="number" min="1" max={Math.min(stock, 99)} value={quantity} onChange={(event) => setQuantity(Math.max(1, Math.min(stock, 99, Number(event.target.value))))} />
    <button className="store-button" disabled={!ready || pending} onClick={submit}>{pending ? "Adding…" : "Add to cart"}</button>
  </div>
    {error && <p className="cart-error" role="alert">{error} {error.includes("sign in") && <Link href={`/login?callbackUrl=/products/${slug}`}>Sign in</Link>}</p>}
    {message && <p className="cart-success" role="status">{message}</p>}
  </div>;
}
