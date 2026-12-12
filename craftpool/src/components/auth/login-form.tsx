"use client";

import { useActionState } from "react";
import Link from "next/link";
import { loginAction } from "@/app/actions/auth";
import { ActionMessage } from "./action-message";

export function LoginForm({ callbackUrl }: { callbackUrl?: string }) {
  const [state, action, pending] = useActionState(loginAction, {});
  return (
    <form action={action} className="auth-form">
      <input type="hidden" name="callbackUrl" value={callbackUrl ?? "/account"} />
      <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
      <label>Password<input name="password" type="password" autoComplete="current-password" required minLength={8} maxLength={128} /></label>
      <ActionMessage state={state} />
      <button className="primary-button" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
      <p className="form-footnote">New to CraftPool? <Link href="/register">Create an account</Link></p>
    </form>
  );
}
