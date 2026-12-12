import Link from "next/link";
import { RegisterForm } from "@/components/auth/register-form";

export default function RegisterPage() {
  return (
    <main className="auth-shell">
      <Link className="auth-brand" href="/">craftpool<span>.</span></Link>
      <section className="auth-card">
        <p className="eyebrow">JOIN THE GOOD THINGS</p><h1>Make yourself at home.</h1><p className="auth-intro">Create an account to discover makers or open your own shop.</p>
        <RegisterForm />
      </section>
    </main>
  );
}
