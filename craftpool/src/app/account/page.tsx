import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/../auth";
import { prisma } from "@/lib/prisma";
import { ProfileForms } from "@/components/account/profile-forms";
import { logoutAction } from "@/app/actions/profile";

export default async function AccountPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { name: true, email: true, role: true, avatarUrl: true, addresses: { orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] } },
  });
  if (!user) redirect("/login");

  return <main className="account-shell">
    <header className="account-header"><Link className="auth-brand" href="/">craftpool<span>.</span></Link><div className="account-header-actions"><span>{user.email}</span><form action={logoutAction}><button className="subtle-button">Sign out</button></form></div></header>
    <div className="account-content"><div className="account-title"><p className="eyebrow">YOUR CRAFTPOOL</p><h1>Account settings</h1><p>Manage your profile and delivery details.</p></div>
      <div className="account-role">Account type <strong>{user.role.toLowerCase()}</strong>{user.role === "SELLER" && <Link href="/seller">Open seller dashboard →</Link>}<Link href="/account/orders">View orders →</Link></div>
      <ProfileForms name={user.name} avatarUrl={user.avatarUrl} addresses={user.addresses} />
    </div>
  </main>;
}
