import Link from "next/link";
import { SiteNav } from "@/components/store/site-nav";
import { SiteFooter } from "@/components/store/site-footer";

export default function NotFound() {
  return <><SiteNav /><main className="route-state"><p className="store-eyebrow">404 · NOT FOUND</p><h1>We couldn’t find that page.</h1><p>The link may be old, or this handmade find has moved on.</p><Link className="store-button" href="/">Back to CraftPool</Link></main><SiteFooter /></>;
}
