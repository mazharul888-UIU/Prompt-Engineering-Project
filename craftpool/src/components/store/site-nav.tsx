import Link from "next/link";
import { Search } from "lucide-react";
import { CartDrawer } from "./cart-drawer";
import { InboxLink } from "@/components/chat/inbox-link";
import { NavAccount } from "./nav-account";

export function SiteNav() {
  return <header className="craft-nav"><div className="craft-nav-inner">
    <Link href="/" className="craft-nav-brand" aria-label="CraftPool home"><span className="craft-nav-brand-mark" aria-hidden="true">c</span><span>craftpool<span className="craft-nav-brand-dot">.</span></span></Link>
    <nav className="craft-nav-links" aria-label="Main navigation"><Link href="/products">Shop all</Link><Link href="/group-deals">Group deals</Link><Link href="/#how-it-works">How it works</Link></nav>
    <form action="/products" method="get" role="search" className="craft-nav-search"><input name="q" type="search" maxLength={100} aria-label="Search products" placeholder="Search handmade goods"/><button type="submit" aria-label="Search products"><Search size={19} aria-hidden="true" /></button></form>
    <div className="craft-nav-actions"><NavAccount /><InboxLink /><CartDrawer /></div>
  </div></header>;
}
