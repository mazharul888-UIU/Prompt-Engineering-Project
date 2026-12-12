"use client";

import { useActionState } from "react";
import { archiveSellerProductAction, updateSellerFulfillmentAction } from "@/app/actions/seller";
import type { ActionState } from "@/app/actions/auth";

export function ArchiveProductButton({ productId }: { productId: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(archiveSellerProductAction, {});
  return <form action={action}><input type="hidden" name="productId" value={productId} /><button className="seller-danger" disabled={pending}>{pending ? "Archiving…" : "Archive"}</button>{state.error && <span className="form-error">{state.error}</span>}</form>;
}

export function FulfillmentButton({ orderItemId, status, nextStatus }: { orderItemId: string; status: string; nextStatus: "SHIPPED" | "DELIVERED" }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(updateSellerFulfillmentAction, {});
  return <form action={action} className="fulfillment-action"><input type="hidden" name="orderItemId" value={orderItemId} /><input type="hidden" name="status" value={nextStatus} />
    <span className={`order-status status-${status.toLowerCase()}`}>{status.toLowerCase()}</span>
    <button className="seller-button seller-button-small" disabled={pending}>{pending ? "Saving…" : `Mark ${nextStatus.toLowerCase()}`}</button>{state.error && <span className="form-error">{state.error}</span>}
  </form>;
}
