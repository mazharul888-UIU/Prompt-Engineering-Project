"use client";

import { useActionState } from "react";
import { deleteAddressAction, saveAddressAction, updateProfileAction } from "@/app/actions/profile";
import type { ActionState } from "@/app/actions/auth";
import { ActionMessage } from "@/components/auth/action-message";

type AddressData = {
  id: string; label: string; recipient: string; line1: string; line2: string | null;
  city: string; region: string | null; postalCode: string; country: string; isDefault: boolean;
};

function ProfileForm({ name, avatarUrl }: { name: string; avatarUrl: string | null }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(updateProfileAction, {});
  return <form action={action} className="profile-form">
    <label>Full name<input name="name" defaultValue={name} required minLength={2} maxLength={80} /></label>
    <label>Avatar image URL<input name="avatarUrl" type="url" defaultValue={avatarUrl ?? ""} placeholder="https://…" /></label>
    <ActionMessage state={state} /><button className="primary-button" disabled={pending}>{pending ? "Saving…" : "Save profile"}</button>
  </form>;
}

function AddressForm({ address }: { address?: AddressData }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveAddressAction, {});
  return <form action={action} className="profile-form address-form">
    {address && <input type="hidden" name="id" value={address.id} />}
    <div className="form-grid">
      <label>Label<input name="label" defaultValue={address?.label ?? "Home"} required maxLength={40} /></label>
      <label>Recipient<input name="recipient" defaultValue={address?.recipient ?? ""} autoComplete="name" required maxLength={100} /></label>
      <label className="span-two">Address line 1<input name="line1" defaultValue={address?.line1 ?? ""} autoComplete="address-line1" required maxLength={120} /></label>
      <label className="span-two">Address line 2<input name="line2" defaultValue={address?.line2 ?? ""} autoComplete="address-line2" maxLength={120} /></label>
      <label>City<input name="city" defaultValue={address?.city ?? ""} autoComplete="address-level2" required maxLength={80} /></label>
      <label>State / region<input name="region" defaultValue={address?.region ?? ""} autoComplete="address-level1" maxLength={80} /></label>
      <label>Postal code<input name="postalCode" defaultValue={address?.postalCode ?? ""} autoComplete="postal-code" required maxLength={20} /></label>
      <label>Country<input name="country" defaultValue={address?.country ?? ""} autoComplete="country-name" required maxLength={80} /></label>
    </div>
    <label className="checkbox-label"><input type="checkbox" name="isDefault" defaultChecked={address?.isDefault ?? false} /> Make this my default address</label>
    <ActionMessage state={state} />
    <div className="button-row"><button className="primary-button" disabled={pending}>{pending ? "Saving…" : address ? "Save address" : "Add address"}</button>
      {address && <button className="subtle-button" formAction={deleteAddressAction} name="id" value={address.id}>Remove</button>}</div>
  </form>;
}

export function ProfileForms({ name, avatarUrl, addresses }: { name: string; avatarUrl: string | null; addresses: AddressData[] }) {
  return <>
    <section className="account-section"><div className="account-section-heading"><div><p className="eyebrow">YOUR DETAILS</p><h2>Profile</h2></div></div><ProfileForm name={name} avatarUrl={avatarUrl} /></section>
    <section className="account-section"><div className="account-section-heading"><div><p className="eyebrow">DELIVERY DETAILS</p><h2>Addresses</h2></div></div>
      {addresses.map((address) => <div className="saved-address" key={address.id}><div className="saved-address-heading"><strong>{address.label}</strong>{address.isDefault && <span>Default</span>}</div><AddressForm address={address} /></div>)}
      <div className="saved-address"><h3>Add an address</h3><AddressForm /></div>
    </section>
  </>;
}
