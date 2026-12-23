import Link from "next/link";
import { RegisterForm } from "@/components/auth/register-form";

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string; role?: string }> }) {
  const raw = await searchParams;
  const callbackUrl = typeof raw.callbackUrl === "string" ? raw.callbackUrl.slice(0, 500) : undefined;
  return (
    <main className="auth-shell">
      <Link className="auth-brand" href="/">craftpool<span>.</span></Link>
      <section className="auth-card">
        <p className="eyebrow">JOIN THE GOOD THINGS</p><h1>Make yourself at home.</h1><p className="auth-intro">Create an account to discover makers or open your own shop.</p>
        <RegisterForm callbackUrl={callbackUrl} initialRole={raw.role === "seller" ? "SELLER" : "CUSTOMER"} />
      </section>
    </main>
  );
}
