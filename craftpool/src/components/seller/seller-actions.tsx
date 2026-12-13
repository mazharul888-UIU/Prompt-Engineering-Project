"use client";

import { useActionState } from "react";
import { setSellerProductActiveAction, updateSellerFulfillmentAction } from "@/app/actions/seller";
import type { ActionState } from "@/app/actions/auth";

export function ProductVisibilityButton({ productId, active }: { productId: string; active: boolean }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(setSellerProductActiveAction, {});
  return <form action={action} className="seller-visibility-form"><input type="hidden" name="productId" value={productId} /><input type="hidden" name="active" value={String(!active)} /><button className={active ? "seller-danger" : "seller-button seller-button-small"} disabled={pending}>{pending ? "Saving…" : active ? "Remove from shop" : "Restore to shop"}</button>{state.error && <span className="form-error" role="alert">{state.error}</span>}{state.success && <span className="form-success" role="status">{state.success}</span>}</form>;
}

export function FulfillmentButton({ orderItemId, status, nextStatus }: { orderItemId: string; status: string; nextStatus: "SHIPPED" | "DELIVERED" }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(updateSellerFulfillmentAction, {});
  return <form action={action} className="fulfillment-action"><input type="hidden" name="orderItemId" value={orderItemId} /><input type="hidden" name="status" value={nextStatus} />
    <span className={`order-status status-${status.toLowerCase()}`}>{status.toLowerCase()}</span>
    <button className="seller-button seller-button-small" disabled={pending}>{pending ? "Saving…" : `Mark ${nextStatus.toLowerCase()}`}</button>{state.error && <span className="form-error">{state.error}</span>}
  </form>;
}
