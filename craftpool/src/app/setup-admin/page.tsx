import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/../auth";
import { prisma } from "@/lib/prisma";
import { AdminBootstrapForm } from "@/components/auth/admin-bootstrap-form";

export default async function SetupAdminPage() {
  const session = await auth();
  if (session?.user?.role === "ADMIN") redirect("/admin");
  const adminExists = Boolean(await prisma.user.findFirst({ where: { role: "ADMIN" }, select: { id: true } }));
  return <main className="auth-shell"><Link className="auth-brand" href="/">craftpool<span>.</span></Link><section className="auth-card">
    <p className="eyebrow">SECURE FIRST-TIME SETUP</p><h1>Create the admin account</h1>
    {adminExists ? <><p className="auth-intro">The first admin account has already been created. Sign in to manage the shop and answer support messages.</p><Link className="primary-button" href="/login">Go to sign in</Link></> : <><p className="auth-intro">This one-time setup is available only until the first admin account is created.</p><AdminBootstrapForm /></>}
  </section></main>;
}
