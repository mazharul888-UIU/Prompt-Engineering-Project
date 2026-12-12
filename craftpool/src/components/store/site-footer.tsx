import Link from "next/link";

export function SiteFooter() {
  return <footer className="store-footer"><div className="store-footer-inner">
    <Link href="/" className="store-brand"><span className="store-brand-mark">c</span> craftpool<span className="store-brand-dot">.</span></Link>
    <p>Made with care, for the people who care.</p>
    <div className="footer-links"><Link href="/products">Shop</Link><Link href="/register">Sell on CraftPool</Link><Link href="/account">Your account</Link></div>
    <small>© {new Date().getFullYear()} CraftPool</small>
  </div></footer>;
}
