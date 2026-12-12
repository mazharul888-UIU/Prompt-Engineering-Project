"use client";

import { useActionState } from "react";
import { submitReviewAction } from "@/app/actions/reviews";
import { ActionMessage } from "@/components/auth/action-message";

export function ReviewForm({ productId }: { productId: string }) {
  const [state, action, pending] = useActionState(submitReviewAction, {});
  return <form action={action} className="review-form">
    <input type="hidden" name="productId" value={productId} />
    <label>Rating<select name="rating" defaultValue="5"><option value="5">5 stars</option><option value="4">4 stars</option><option value="3">3 stars</option><option value="2">2 stars</option><option value="1">1 star</option></select></label>
    <label>Your review <span>(optional)</span><textarea name="body" rows={4} maxLength={2000} placeholder="What did you think?" /></label>
    <ActionMessage state={state} />
    <button className="store-button" disabled={pending}>{pending ? "Saving…" : "Submit review"}</button>
  </form>;
}
