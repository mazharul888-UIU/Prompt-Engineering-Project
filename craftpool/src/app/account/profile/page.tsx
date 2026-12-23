import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/../auth";
import { prisma } from "@/lib/prisma";
import { ProfileForms } from "@/components/account/profile-forms";
import { SiteNav } from "@/components/store/site-nav";
import { SiteFooter } from "@/components/store/site-footer";

export default async function AccountProfilePage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/account/profile");
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { name: true, email: true, role: true, avatarUrl: true, sellerProfile: { select: { shopName: true, bio: true } }, addresses: { orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }], select: { id: true, label: true, recipient: true, line1: true, line2: true, city: true, region: true, postalCode: true, country: true, isDefault: true, _count: { select: { orders: true } } } } },
  });
  if (!user) redirect("/login");
  const dashboardUrl = user.role === "ADMIN" ? "/admin" : user.role === "SELLER" ? "/seller" : "/account";

  return <><SiteNav /><main className="store-wrap account-profile-page">
    <Link className="profile-back-link" href={dashboardUrl}>← Back to {user.role === "CUSTOMER" ? "dashboard" : `${user.role.toLowerCase()} dashboard`}</Link>
    <header className="profile-page-heading"><div><p className="store-eyebrow">ACCOUNT SETTINGS</p><h1>Your profile</h1><p>Update your personal details and saved addresses.</p></div><div className="profile-account-badge"><strong>{user.role.toLowerCase()}</strong><span>{user.email}</span></div></header>
    <div className="profile-page-content"><ProfileForms name={user.name} avatarUrl={user.avatarUrl} addresses={user.addresses.map((address) => ({ ...address, orderCount: address._count.orders }))} sellerProfile={user.sellerProfile} /></div>
  </main><SiteFooter /></>;
}
