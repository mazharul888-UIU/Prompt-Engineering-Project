"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { loginAction } from "@/app/actions/auth";
import { ActionMessage } from "./action-message";

export function LoginForm({ callbackUrl }: { callbackUrl?: string }) {
  const [state, action, pending] = useActionState(loginAction, {});
  const [showPassword, setShowPassword] = useState(false);
  const registerHref = callbackUrl ? `/register?callbackUrl=${encodeURIComponent(callbackUrl)}` : "/register";
  return (
    <form action={action} className="auth-form">
      <input type="hidden" name="callbackUrl" value={callbackUrl ?? ""} />
      <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
      <label>Password<div className="auth-password-field"><input name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" required minLength={8} maxLength={128} /><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? "Hide" : "Show"}</button></div></label>
      <ActionMessage state={state} />
      <button className="primary-button" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
      <p className="form-footnote">New to CraftPool? <Link href={registerHref}>Create an account</Link></p>
    </form>
  );
}
