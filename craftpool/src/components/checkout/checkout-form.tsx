"use client";

import { useActionState } from "react";
import { createCheckoutAction } from "@/app/actions/checkout";

type ShippingAddress = { recipient: string; line1: string; line2: string | null; city: string; region: string | null; postalCode: string; country: string };

export function CheckoutForm({ address, total, disabled = false }: { address?: ShippingAddress; total: number; disabled?: boolean }) {
  const [state, action, pending] = useActionState(createCheckoutAction, {});
  return <form action={action} className="checkout-form">
    <section className="checkout-panel"><p className="store-eyebrow">WHERE SHOULD WE SEND IT?</p><h2>Shipping address</h2>
      <label>Full name<input name="recipient" autoComplete="name" defaultValue={address?.recipient} required minLength={2} maxLength={100} /></label>
      <label>Address line 1<input name="line1" autoComplete="address-line1" defaultValue={address?.line1} required minLength={3} maxLength={120} /></label>
      <label>Address line 2 <span>Optional</span><input name="line2" autoComplete="address-line2" defaultValue={address?.line2 ?? ""} maxLength={120} /></label>
      <div className="checkout-fields-two"><label>City<input name="city" autoComplete="address-level2" defaultValue={address?.city} required minLength={2} maxLength={80} /></label><label>State / region<input name="region" autoComplete="address-level1" defaultValue={address?.region ?? ""} maxLength={80} /></label></div>
      <div className="checkout-fields-two"><label>Postal code<input name="postalCode" autoComplete="postal-code" defaultValue={address?.postalCode} required minLength={2} maxLength={20} /></label><label>Country<input name="country" autoComplete="country-name" defaultValue={address?.country} required minLength={2} maxLength={80} /></label></div>
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      <button className="store-button checkout-submit" disabled={pending || disabled}>{pending ? "Preparing secure checkout…" : `Continue to payment · $${total.toFixed(2)}`}</button>
      <p className="checkout-security">Secure payment powered by Stripe. Your card details never touch CraftPool.</p>
    </section>
  </form>;
}
