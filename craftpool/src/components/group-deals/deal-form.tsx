"use client";

import { useActionState, useEffect, useState } from "react";
import { createGroupDealAction } from "@/app/actions/group-deals";
import type { ActionState } from "@/app/actions/auth";

type ProductOption = { id: string; title: string; price: number; stock: number };

export function DealForm({ products }: { products: ProductOption[] }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(createGroupDealAction, {});
  const [offset, setOffset] = useState(0);
  const [minimum, setMinimum] = useState("");
  useEffect(() => {
    setOffset(new Date().getTimezoneOffset());
    const local = new Date(Date.now() - new Date().getTimezoneOffset() * 60_000 + 60_000).toISOString().slice(0, 16);
    setMinimum(local);
  }, []);
  return <form className="seller-product-form group-deal-form" action={action}>
    <label>Product<select name="productId" required defaultValue=""><option value="" disabled>Choose a product</option>{products.map((product) => <option key={product.id} value={product.id}>{product.title} · ${product.price.toFixed(2)} · {product.stock} in stock</option>)}</select></label>
    <label>Deal deadline<input name="deadline" type="datetime-local" min={minimum} required /></label>
    <input type="hidden" name="timezoneOffset" value={offset} />
    <label>Buyer tiers <span>Comma-separated buyer-count:discount pairs, such as 5:10, 15:20, 30:30</span><input name="tiers" placeholder="5:10, 15:20, 30:30" maxLength={300} required /></label>
    <p className="seller-muted">Each participant can buy one item. Checkout links are created when the deadline passes and a discount tier is reached.</p>
    {state.error && <p className="form-error" role="alert">{state.error}</p>}{state.success && <p className="form-success" role="status">{state.success}</p>}
    <button className="seller-button" disabled={pending || products.length === 0}>{pending ? "Publishing…" : "Publish group deal"}</button>
  </form>;
}
