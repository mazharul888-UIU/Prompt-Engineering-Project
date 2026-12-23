"use client";

import Image from "next/image";
import { useActionState, useState } from "react";
import { deleteAddressAction, saveAddressAction, updateProfileAction, updateSellerShopAction } from "@/app/actions/profile";
import type { ActionState } from "@/app/actions/auth";
import { ActionMessage } from "@/components/auth/action-message";

type AddressData = {
  id: string; label: string; recipient: string; line1: string; line2: string | null;
  city: string; region: string | null; postalCode: string; country: string; isDefault: boolean; orderCount: number;
};
type SellerProfileData = { shopName: string; bio: string } | null;

function ProfileForm({ name, avatarUrl: initialAvatar }: { name: string; avatarUrl: string | null }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(updateProfileAction, {});
  const [avatarUrl, setAvatarUrl] = useState(initialAvatar ?? "");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  async function upload(file?: File) {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setUploadError("Choose a JPEG, PNG, or WebP image under 2 MB."); return;
    }
    setUploading(true); setUploadError("");
    const data = new FormData(); data.set("file", file);
    try {
      const response = await fetch("/api/account/avatar", { method: "POST", body: data });
      const result = await response.json() as { url?: string; error?: string };
      if (!response.ok || !result.url) setUploadError(result.error ?? "Photo upload failed.");
      else setAvatarUrl(result.url);
    } catch { setUploadError("Photo upload failed. Please try again."); }
    finally { setUploading(false); }
  }

  return <form action={action} className="profile-form">
    <div className="profile-photo-row"><div className="profile-avatar">{avatarUrl ? <Image src={avatarUrl} alt="Your profile photo" width={76} height={76} unoptimized /> : <span>{name.trim().charAt(0).toUpperCase() || "C"}</span>}</div><div><label>Profile photo<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; void upload(file); }} /></label><p>JPEG, PNG, or WebP · 2 MB maximum.</p>{avatarUrl && <button type="button" className="profile-text-button" onClick={() => setAvatarUrl("")}>Remove photo</button>}</div></div>
    {uploading && <p className="form-success" role="status">Uploading photo…</p>}{uploadError && <p className="form-error" role="alert">{uploadError}</p>}
    <input type="hidden" name="avatarUrl" value={avatarUrl} />
    <label>Full name<input name="name" defaultValue={name} autoComplete="name" required minLength={2} maxLength={80} /></label>
    <ActionMessage state={state} /><button className="primary-button" disabled={pending || uploading}>{pending ? "Saving…" : "Save profile"}</button>
  </form>;
}

function SellerShopForm({ profile }: { profile: NonNullable<SellerProfileData> }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(updateSellerShopAction, {});
  return <form action={action} className="profile-form"><label>Shop name<input name="shopName" defaultValue={profile.shopName} required minLength={2} maxLength={80} /></label>
    <label>About your shop<textarea name="bio" defaultValue={profile.bio} rows={4} maxLength={1000} placeholder="Tell buyers about your craft and process." /></label>
    <ActionMessage state={state} /><button className="primary-button" disabled={pending}>{pending ? "Saving…" : "Save shop details"}</button>
  </form>;
}

function AddressForm({ address }: { address?: AddressData }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveAddressAction, {});
  return <form action={action} className="profile-form address-form">
    {address && <input type="hidden" name="id" value={address.id} />}
    <div className="form-grid">
      <label>Label<input name="label" defaultValue={address?.label ?? "Home"} placeholder="Home or work" required maxLength={40} /></label>
      <label>Recipient<input name="recipient" defaultValue={address?.recipient ?? ""} autoComplete="name" required maxLength={100} /></label>
      <label className="span-two">Address line 1<input name="line1" defaultValue={address?.line1 ?? ""} autoComplete="address-line1" required maxLength={120} /></label>
      <label className="span-two">Address line 2 <span className="profile-optional">Optional</span><input name="line2" defaultValue={address?.line2 ?? ""} autoComplete="address-line2" maxLength={120} /></label>
      <label>City<input name="city" defaultValue={address?.city ?? ""} autoComplete="address-level2" required maxLength={80} /></label>
      <label>State / region<input name="region" defaultValue={address?.region ?? ""} autoComplete="address-level1" maxLength={80} /></label>
      <label>Postal code<input name="postalCode" defaultValue={address?.postalCode ?? ""} autoComplete="postal-code" required maxLength={20} /></label>
      <label>Country<input name="country" defaultValue={address?.country ?? ""} autoComplete="country-name" required maxLength={80} /></label>
    </div>
    <label className="checkbox-label"><input type="checkbox" name="isDefault" defaultChecked={address?.isDefault ?? false} /> Use as my default address</label>
    <ActionMessage state={state} /><button className="primary-button" disabled={pending}>{pending ? "Saving…" : address ? "Save address" : "Add address"}</button>
  </form>;
}

function RemoveAddress({ address }: { address: AddressData }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(deleteAddressAction, {});
  if (address.orderCount) return <p className="profile-address-note">This address is used on an order, so it cannot be removed.</p>;
  return <details className="profile-remove-address"><summary>Remove this address</summary><p>This address will be deleted from your saved list.</p><form action={action}><input type="hidden" name="id" value={address.id} /><button className="subtle-button" disabled={pending}>{pending ? "Removing…" : "Confirm removal"}</button><ActionMessage state={state} /></form></details>;
}

export function ProfileForms({ name, avatarUrl, addresses, sellerProfile }: { name: string; avatarUrl: string | null; addresses: AddressData[]; sellerProfile: SellerProfileData }) {
  return <>
    <section className="account-section"><div className="account-section-heading"><div><p className="eyebrow">YOUR DETAILS</p><h2>Personal profile</h2></div></div><ProfileForm name={name} avatarUrl={avatarUrl} /></section>
    {sellerProfile && <section className="account-section"><div className="account-section-heading"><div><p className="eyebrow">MAKER STUDIO</p><h2>Your shop</h2></div></div><SellerShopForm profile={sellerProfile} /></section>}
    <section className="account-section"><div className="account-section-heading"><div><p className="eyebrow">DELIVERY DETAILS</p><h2>Saved addresses</h2></div></div>
      {addresses.length === 0 && <p className="profile-address-note">No address saved yet. Add one to make checkout faster.</p>}
      <div className="profile-address-list">{addresses.map((address) => <details className="saved-address" key={address.id}><summary><span><strong>{address.label}</strong><small>{address.line1}, {address.city}, {address.country}</small></span><span className="profile-address-summary-actions">{address.isDefault && <b>Default</b>}<em>{address.orderCount ? "View" : "Edit"}</em></span></summary><div className="saved-address-form">{address.orderCount ? <><p className="profile-address-note">This address is kept with a past order. Add another address for future deliveries.</p><address>{address.recipient}<br />{address.line1}{address.line2 && <>, {address.line2}</>}<br />{address.city}{address.region && `, ${address.region}`} {address.postalCode}<br />{address.country}</address></> : <><AddressForm address={address} /><RemoveAddress address={address} /></>}</div></details>)}</div>
      <details className="saved-address profile-add-address" open={addresses.length === 0}><summary><strong>+ Add another address</strong></summary><div className="saved-address-form"><AddressForm /></div></details>
    </section>
  </>;
}
