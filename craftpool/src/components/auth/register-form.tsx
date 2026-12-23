"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { registerAction } from "@/app/actions/auth";
import { ActionMessage } from "./action-message";

export function RegisterForm({ callbackUrl, initialRole = "CUSTOMER" }: { callbackUrl?: string; initialRole?: "CUSTOMER" | "SELLER" }) {
  const [role, setRole] = useState<"CUSTOMER" | "SELLER">(initialRole);
  const [showPassword, setShowPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [state, action, pending] = useActionState(registerAction, {});
  const loginHref = callbackUrl ? `/login?callbackUrl=${encodeURIComponent(callbackUrl)}` : "/login";

  return <form action={action} className="auth-form">
    <input type="hidden" name="callbackUrl" value={callbackUrl ?? ""} />
    <fieldset className="auth-role-picker"><legend>How will you use CraftPool?</legend>
      <label className={role === "CUSTOMER" ? "is-selected" : ""}><input type="radio" name="role" value="CUSTOMER" checked={role === "CUSTOMER"} onChange={() => setRole("CUSTOMER")} /><span><strong>Shop handmade</strong><small>Discover products and track your orders.</small></span></label>
      <label className={role === "SELLER" ? "is-selected" : ""}><input type="radio" name="role" value="SELLER" checked={role === "SELLER"} onChange={() => setRole("SELLER")} /><span><strong>Sell my craft</strong><small>Open a shop and manage your listings.</small></span></label>
    </fieldset>
    {role === "SELLER" && <label>Shop name<input name="shopName" autoComplete="organization" placeholder="Your shop name" required minLength={2} maxLength={80} /><span className="auth-field-help">You can update your shop details later.</span></label>}
    <label>Your name<input name="name" autoComplete="name" placeholder="Your full name" required minLength={2} maxLength={80} /></label>
    <label>Email address<input name="email" type="email" autoComplete="email" placeholder="you@example.com" required maxLength={254} /></label>
    <label>Password<div className="auth-password-field"><input name="password" type={showPassword ? "text" : "password"} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} maxLength={128} /><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? "Hide" : "Show"}</button></div><span className="auth-field-help">Use at least 8 characters.</span></label>
    <label>Confirm password<input name="confirmPassword" type={showPassword ? "text" : "password"} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required minLength={8} maxLength={128} /></label>
    {confirmPassword && password !== confirmPassword && <p className="auth-inline-hint">Passwords do not match yet.</p>}
    <ActionMessage state={state} />
    <button className="primary-button" disabled={pending || Boolean(confirmPassword && password !== confirmPassword)}>{pending ? "Creating account…" : role === "SELLER" ? "Create seller account" : "Create customer account"}</button>
    <p className="form-footnote">Already have an account? <Link href={loginHref}>Sign in</Link></p>
  </form>;
}
