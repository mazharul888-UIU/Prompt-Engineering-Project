"use client";

import { useState, useActionState } from "react";
import Link from "next/link";
import { registerAction } from "@/app/actions/auth";
import { ActionMessage } from "./action-message";

export function RegisterForm() {
  const [role, setRole] = useState("CUSTOMER");
  const [state, action, pending] = useActionState(registerAction, {});
  return (
    <form action={action} className="auth-form">
      <label>Your name<input name="name" autoComplete="name" required minLength={2} maxLength={80} /></label>
      <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
      <label>Password<input name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={128} /></label>
      <label>I’m joining as
        <select name="role" value={role} onChange={(event) => setRole(event.target.value)}>
          <option value="CUSTOMER">Customer</option><option value="SELLER">Seller</option>
        </select>
      </label>
      {role === "SELLER" && <label>Shop name<input name="shopName" required minLength={2} maxLength={80} /></label>}
      <ActionMessage state={state} />
      <button className="primary-button" disabled={pending}>{pending ? "Creating account…" : "Create account"}</button>
      <p className="form-footnote">Already have an account? <Link href="/login">Sign in</Link></p>
    </form>
  );
}
