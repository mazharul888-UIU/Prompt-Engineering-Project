"use client";

import { useActionState } from "react";
import { setSellerProductActiveAction, updateSellerFulfillmentAction, updateSellerStockAction } from "@/app/actions/seller";
import type { ActionState } from "@/app/actions/auth";

export function SellerStockForm({ productId, stock }: { productId: string; stock: number }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(updateSellerStockAction, {});
  return <form action={action} className="seller-stock-form"><input type="hidden" name="productId" value={productId} />
    <label>Available stock<input name="stock" type="number" min="0" max="999999" step="1" defaultValue={stock} required aria-label="Available stock" /></label>
    <button className="seller-secondary-button" disabled={pending}>{pending ? "Saving…" : "Update stock"}</button>
    {state.error && <span className="form-error" role="alert">{state.error}</span>}{state.success && <span className="form-success" role="status">{state.success}</span>}
  </form>;
}

export function ProductVisibilityButton({ productId, active }: { productId: string; active: boolean }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(setSellerProductActiveAction, {});
  const form = <form action={action} className="seller-visibility-form"><input type="hidden" name="productId" value={productId} /><input type="hidden" name="active" value={String(!active)} />
    <button className={active ? "seller-danger" : "seller-secondary-button"} disabled={pending}>{pending ? "Saving…" : active ? "Confirm removal" : "Restore listing"}</button>
    {state.error && <span className="form-error" role="alert">{state.error}</span>}{state.success && <span className="form-success" role="status">{state.success}</span>}
  </form>;
  if (!active) return form;
  return <details className="seller-remove-details"><summary>Remove listing</summary><p>Buyers will no longer see this product. You can restore it later.</p>{form}</details>;
}

export function FulfillmentButton({ orderItemId, status, nextStatus }: { orderItemId: string; status: string; nextStatus: "SHIPPED" | "DELIVERED" }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(updateSellerFulfillmentAction, {});
  return <form action={action} className="fulfillment-action"><input type="hidden" name="orderItemId" value={orderItemId} /><input type="hidden" name="status" value={nextStatus} />
    <span className={`order-status status-${status.toLowerCase()}`}>{status.toLowerCase()}</span>
    <button className="seller-button seller-button-small" disabled={pending}>{pending ? "Saving…" : `Mark ${nextStatus.toLowerCase()}`}</button>{state.error && <span className="form-error" role="alert">{state.error}</span>}
  </form>;
}
