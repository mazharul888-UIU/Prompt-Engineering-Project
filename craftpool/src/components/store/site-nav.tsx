import Link from "next/link";
import { CartDrawer } from "./cart-drawer";
import { InboxLink } from "@/components/chat/inbox-link";

export function SiteNav() {
  return <header className="store-nav"><div className="store-nav-inner">
    <Link href="/" className="store-brand"><span className="store-brand-mark">c</span> craftpool<span className="store-brand-dot">.</span></Link>
    <nav className="store-nav-links" aria-label="Main navigation"><Link href="/products">Shop all</Link><Link href="/group-deals">Group deals</Link><Link href="/#how-it-works">How it works</Link></nav>
    <form action="/products" className="nav-search"><input name="q" aria-label="Search handmade goods" placeholder="Search handmade goods"/><button aria-label="Search">⌕</button></form>
    <div className="store-nav-actions"><Link href="/login">Sign in</Link><Link className="store-join" href="/register">Join free <span>↗</span></Link><InboxLink /><CartDrawer /></div>
  </div></header>;
}
