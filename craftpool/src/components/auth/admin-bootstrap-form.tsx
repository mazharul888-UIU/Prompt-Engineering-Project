"use client";

import { useActionState } from "react";
import Link from "next/link";
import { bootstrapAdminAction } from "@/app/actions/auth";
import { ActionMessage } from "@/components/auth/action-message";

export function AdminBootstrapForm() {
  const [state, action, pending] = useActionState(bootstrapAdminAction, {});
  return <form action={action} className="auth-form">
    <label>Your name<input name="name" autoComplete="name" required minLength={2} maxLength={80} /></label>
    <label>Admin email<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
    <label>Password<input name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={128} /><span>Use at least 12 characters.</span></label>
    <label>One-time setup code<input name="setupCode" type="password" autoComplete="off" required maxLength={200} /></label>
    <ActionMessage state={state} />
    <button className="primary-button" disabled={pending}>{pending ? "Creating admin…" : "Create admin account"}</button>
    {state.success && <p className="form-footnote"><Link href="/login">Go to sign in</Link></p>}
  </form>;
}
