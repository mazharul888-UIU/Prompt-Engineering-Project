import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, MessageCircle, ShieldCheck, ShoppingBag, Sparkles } from "lucide-react";
import { getCategories, getFeaturedGroupDeals, getFeaturedProducts } from "@/lib/catalog";
import { ProductGrid } from "@/components/store/product-card";
import { DealCard } from "@/components/group-deals/deal-card";
import { readGroupDealTiers } from "@/lib/group-deals";
import { SiteNav } from "@/components/store/site-nav";
import { SiteFooter } from "@/components/store/site-footer";

export const revalidate = 60;
export const dynamic = "force-dynamic";

export default async function Home() {
  const [products, categories, deals] = await Promise.all([getFeaturedProducts(), getCategories(), getFeaturedGroupDeals()]);

  return <><SiteNav /><main className="home-page">
    <div className="home-announcement"><div className="store-wrap"><span>Discover original goods from independent makers</span><Link href="/group-deals">Shop group deals <ArrowRight size={14} aria-hidden="true" /></Link></div></div>

    <section className="home-hero store-wrap" aria-labelledby="home-title">
      <div className="home-hero-copy">
        <p className="store-eyebrow">THE HANDMADE MARKETPLACE</p>
        <h1 id="home-title">Find something <em>made to mean more.</em></h1>
        <p>Shop thoughtful pieces made by independent sellers. Discover your next favorite find, ask the maker a question, and bring something special home.</p>
        <div className="home-hero-actions"><Link className="store-button" href="/products">Shop all products <ArrowUpRight size={17} aria-hidden="true" /></Link><Link className="home-text-link" href="#shop-categories">Browse categories <ArrowRight size={16} aria-hidden="true" /></Link></div>
        <div className="home-hero-proof"><span><Sparkles size={16} aria-hidden="true" /> Made by independent sellers</span><span><ShieldCheck size={16} aria-hidden="true" /> Secure checkout</span></div>
      </div>
      <div className="home-hero-art"><Image className="home-hero-image" src="/hero-handmade.jpg" alt="Handmade ceramic vase with flowering branches" width={1200} height={800} priority sizes="(max-width: 700px) 100vw, 50vw" /><div className="home-image-caption"><span className="home-image-caption-icon"><Sparkles size={20} aria-hidden="true" /></span><div><strong>Good things take making.</strong><small>Find yours at CraftPool.</small></div></div></div>
    </section>

    <section className="home-benefits store-wrap" id="how-it-works" aria-label="Why shop with CraftPool"><div><ShoppingBag size={22} aria-hidden="true" /><span><strong>Shop small</strong><small>Support independent makers</small></span></div><div><MessageCircle size={22} aria-hidden="true" /><span><strong>Talk to the maker</strong><small>Questions are always welcome</small></span></div><div><ShieldCheck size={22} aria-hidden="true" /><span><strong>Checkout with confidence</strong><small>Secure online payment</small></span></div></section>

    <section className="category-section store-wrap" id="shop-categories"><div className="store-section-heading"><div><p className="store-eyebrow">FIND YOUR KIND OF WONDERFUL</p><h2>Shop by <em>category</em></h2><p>Start with what catches your eye.</p></div><Link href="/products">Explore everything <ArrowUpRight size={15} aria-hidden="true" /></Link></div>
      {categories.length ? <div className="category-chips">{categories.map((category, index) => <Link key={category.id} href={`/products?category=${encodeURIComponent(category.slug)}`}><span className="category-number">{String(index + 1).padStart(2, "0")}</span><strong>{category.name}</strong><span className="category-link-label">Shop collection <ArrowUpRight size={15} aria-hidden="true" /></span></Link>)}</div> : <div className="home-empty-category"><p>Collections are on their way.</p><Link href="/products">Browse all products <ArrowRight size={15} aria-hidden="true" /></Link></div>}
    </section>

    <section className="featured-section" id="featured-products"><div className="store-wrap"><div className="store-section-heading"><div><p className="store-eyebrow">FRESH FROM THE MAKERS</p><h2>Find your next <em>favorite</em></h2><p>Recently added pieces, ready to be discovered.</p></div><Link href="/products">Shop all products <ArrowUpRight size={15} aria-hidden="true" /></Link></div>
      {products.length ? <ProductGrid products={products} showAction /> : <div className="home-empty-products"><ShoppingBag size={28} aria-hidden="true" /><h3>New finds are coming soon.</h3><p>Check back as makers add their first pieces.</p><Link className="store-button" href="/products">Explore the catalog <ArrowRight size={16} aria-hidden="true" /></Link></div>}
    </div></section>

    <section className="group-deals-home"><div className="store-wrap"><div className="store-section-heading"><div><p className="store-eyebrow">BETTER TOGETHER</p><h2>More buyers. <em>Better prices.</em></h2><p>Join a group deal before its deadline. The final price drops as more people join.</p></div><Link href="/group-deals">Explore group deals <ArrowUpRight size={15} aria-hidden="true" /></Link></div>
      {deals.length ? <div className="group-deal-grid">{deals.map((deal) => <DealCard key={deal.id} deal={{ id: deal.id, status: deal.status, deadline: deal.deadline.toISOString(), tiers: readGroupDealTiers(deal.tiers), participantCount: deal._count.members, finalParticipantCount: deal.finalParticipantCount, finalDiscountPercent: deal.finalDiscountPercent, basePrice: Number(deal.product.price), product: { title: deal.product.title, slug: deal.product.slug, image: deal.product.images[0] ?? "/file.svg", seller: deal.product.seller.shopName }, joined: false, paymentUrl: null, orderStatus: null }} />)}</div> : <div className="home-deal-intro"><div><span className="home-deal-symbol"><Sparkles size={27} aria-hidden="true" /></span><h3>Good things are better together.</h3><p>Group deals will appear here when makers launch them.</p></div><Link className="store-button" href="/group-deals">See how group deals work <ArrowRight size={16} aria-hidden="true" /></Link></div>}
    </div></section>

    <section className="home-maker-cta store-wrap"><div><p className="store-eyebrow">FOR THE PEOPLE WHO MAKE</p><h2>Your craft deserves <em>to be found.</em></h2><p>Open your shop, share your work, and connect directly with buyers who love handmade goods.</p><Link href="/register?role=seller" className="store-button store-button-light">Start selling <ArrowUpRight size={17} aria-hidden="true" /></Link></div><span aria-hidden="true">✳</span></section>
  </main><SiteFooter /></>;
}
