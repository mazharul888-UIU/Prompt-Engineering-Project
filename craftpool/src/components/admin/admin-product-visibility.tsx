"use client";

import { useActionState } from "react";
import { setAdminProductActiveAction } from "@/app/actions/admin";
import type { ActionState } from "@/app/actions/auth";

export function AdminProductVisibility({ productId, active }: { productId: string; active: boolean }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(setAdminProductActiveAction, {});
  return <form action={action} className="seller-visibility-form"><input type="hidden" name="productId" value={productId} /><input type="hidden" name="active" value={String(!active)} />
    <button className={active ? "seller-danger" : "seller-button seller-button-small"} disabled={pending}>{pending ? "Saving…" : active ? "Remove from shop" : "Restore to shop"}</button>
    {state.error && <span className="form-error" role="alert">{state.error}</span>}{state.success && <span className="form-success" role="status">{state.success}</span>}
  </form>;
}
