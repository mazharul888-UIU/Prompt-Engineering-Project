import { SiteNav } from "@/components/store/site-nav";
import { SiteFooter } from "@/components/store/site-footer";
import { CartPageClient } from "@/components/store/cart-page-client";

export default function CartPage() {
  return <><SiteNav /><main className="store-wrap cart-page"><p className="store-eyebrow">ALL THE LOVELY THINGS</p><h1>Your cart</h1><CartPageClient /></main><SiteFooter /></>;
}
