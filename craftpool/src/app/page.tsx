import Image from "next/image";
import Link from "next/link";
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
  return <><SiteNav />
    <main>
      <section className="home-hero store-wrap">
        <div className="home-hero-copy"><p className="store-eyebrow">THE GOOD STUFF, TOGETHER</p><h1>Made with care.<br /><em>Found together.</em></h1>
          <p>Meet independent makers and the pieces they pour their hearts into. Find something special, made by someone real.</p>
          <Link className="store-button" href="/products">Find your next favorite <span>↗</span></Link>
          <div className="home-proof"><span>✳</span> Thoughtfully made by real people</div>
        </div>
        <div className="home-hero-art"><div className="home-hero-backdrop" /><Image className="home-hero-image" src="https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?auto=format&fit=crop&w=1200&q=85" alt="Handmade ceramic vase with dried flowers" width={1200} height={1200} priority unoptimized /><span className="home-art-sticker">SMALL BATCH<br />BIG HEART</span></div>
      </section>
      <section className="category-section store-wrap"><div className="store-section-heading"><div><p className="store-eyebrow">MADE BY HAND, FOUND BY YOU</p><h2>Shop by <em>category</em></h2></div><Link href="/products">Explore everything →</Link></div>
        <div className="category-chips">{categories.map((category) => <Link key={category.id} href={`/products?category=${category.slug}`}>{category.name}<span>↗</span></Link>)}</div>
      </section>
      <section className="featured-section"><div className="store-wrap"><div className="store-section-heading"><div><p className="store-eyebrow">A FEW GOOD FINDS</p><h2>Made with <em>heart</em></h2><p>One-of-a-kind little things from people who care.</p></div><Link href="/products">Shop all finds →</Link></div>
          <ProductGrid products={products} />
        </div></section>
      <section className="home-maker-cta store-wrap" id="how-it-works"><div><p className="store-eyebrow">A LITTLE SPACE FOR YOUR BIG IDEAS</p><h2>You make the good stuff.<br /><em>We’ll find your people.</em></h2><p>Grow your audience with a community that loves handmade as much as you do.</p><Link href="/register" className="store-button store-button-light">Open your maker shop <span>↗</span></Link></div><span aria-hidden="true">✳</span></section>
      {deals.length > 0 && <section className="group-deals-home"><div className="store-wrap"><div className="store-section-heading"><div><p className="store-eyebrow">BETTER TOGETHER</p><h2>Group <em>deals</em></h2><p>Join in before the clock runs out. Every buyer gets the final tier price.</p></div><Link href="/group-deals">Explore all deals →</Link></div><div className="group-deal-grid">{deals.map((deal) => <DealCard key={deal.id} deal={{ id: deal.id, status: deal.status, deadline: deal.deadline.toISOString(), tiers: readGroupDealTiers(deal.tiers), participantCount: deal._count.members, finalParticipantCount: deal.finalParticipantCount, finalDiscountPercent: deal.finalDiscountPercent, basePrice: Number(deal.product.price), product: { title: deal.product.title, slug: deal.product.slug, image: deal.product.images[0] ?? "/file.svg", seller: deal.product.seller.shopName }, joined: false, paymentUrl: null, orderStatus: null }} />)}</div></div></section>}
    </main><SiteFooter /></>;
}
