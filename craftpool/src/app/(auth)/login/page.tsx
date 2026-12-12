import Link from "next/link";
import { LoginForm } from "@/components/auth/login-form";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string }> }) {
  const { callbackUrl } = await searchParams;
  return (
    <main className="auth-shell">
      <Link className="auth-brand" href="/">craftpool<span>.</span></Link>
      <section className="auth-card">
        <p className="eyebrow">WELCOME BACK</p><h1>Good to see you.</h1><p className="auth-intro">Sign in to pick up where you left off.</p>
        <LoginForm callbackUrl={callbackUrl} />
      </section>
    </main>
  );
}
