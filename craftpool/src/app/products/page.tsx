import Link from "next/link";
import { z } from "zod";
import { getProducts } from "@/lib/catalog";
import { ProductGrid } from "@/components/store/product-card";
import { SiteNav } from "@/components/store/site-nav";
import { SiteFooter } from "@/components/store/site-footer";
import type { Metadata } from "next";

export const revalidate = 60;
export const metadata: Metadata = { title: "Shop handmade goods", description: "Search and shop thoughtful handmade products from independent makers on CraftPool.", alternates: { canonical: "/products" }, openGraph: { title: "Shop handmade goods", description: "Thoughtful handmade products from independent makers." } };

const querySchema = z.object({
  q: z.string().trim().max(100).optional().catch(undefined),
  category: z.string().regex(/^[a-z0-9-]{1,80}$/).optional().catch(undefined),
  minPrice: z.string().regex(/^\d{1,7}(\.\d{1,2})?$/).optional().catch(undefined),
  maxPrice: z.string().regex(/^\d{1,7}(\.\d{1,2})?$/).optional().catch(undefined),
  minRating: z.enum(["1", "2", "3", "4", "5"]).optional().catch(undefined),
  sort: z.enum(["newest", "price-asc", "price-desc", "rating"]).optional().catch("newest"),
  page: z.string().regex(/^\d{1,6}$/).catch("1").default("1"),
}).superRefine((values, context) => {
  if (values.minPrice && values.maxPrice && Number(values.minPrice) > Number(values.maxPrice)) context.addIssue({ code: "custom", path: ["maxPrice"], message: "Maximum price must be at least the minimum price." });
});

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
function first(value: string | string[] | undefined) { return Array.isArray(value) ? value[0] : value; }

function pageHref(filters: { q: string; category?: string; minPrice?: number; maxPrice?: number; minRating?: number; sort: string }, page: number) {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.category) params.set("category", filters.category);
  if (filters.minPrice !== undefined) params.set("minPrice", String(filters.minPrice));
  if (filters.maxPrice !== undefined) params.set("maxPrice", String(filters.maxPrice));
  if (filters.minRating !== undefined) params.set("minRating", String(filters.minRating));
  if (filters.sort !== "newest") params.set("sort", filters.sort);
  params.set("page", String(page));
  return `/products?${params.toString()}`;
}

export default async function ProductsPage({ searchParams }: { searchParams: SearchParams }) {
  const raw = await searchParams;
  const parsed = querySchema.parse({
    q: first(raw.q), category: first(raw.category), minPrice: first(raw.minPrice),
    maxPrice: first(raw.maxPrice), minRating: first(raw.minRating), sort: first(raw.sort), page: first(raw.page),
  });
  const filters = {
    q: parsed.q ?? "",
    category: parsed.category,
    minPrice: parsed.minPrice === undefined ? undefined : Number(parsed.minPrice),
    maxPrice: parsed.maxPrice === undefined ? undefined : Number(parsed.maxPrice),
    minRating: parsed.minRating === undefined ? undefined : Number(parsed.minRating),
    sort: parsed.sort ?? "newest",
    page: Math.max(1, Number(parsed.page ?? "1")),
  } as const;
  const result = await getProducts(filters);

  return <><SiteNav /><main className="store-wrap products-page">
    <div className="catalog-title"><p className="store-eyebrow">THOUGHTFULLY MADE, JUST FOR YOU</p><h1>Shop the <em>good stuff.</em></h1><p>Find useful, beautiful things made by independent makers.</p></div>
    <div className="catalog-layout">
      <aside className="filter-panel"><form action="/products" method="get" className="filter-form">
        <div className="filter-title-row"><h2>Filter finds</h2><Link href="/products">Clear</Link></div>
        <label>Search by title<input name="q" type="search" maxLength={100} placeholder="What are you looking for?" defaultValue={filters.q} /></label>
        <label>Category<select name="category" defaultValue={filters.category ?? ""}><option value="">All categories</option>{result.categories.map((category) => <option key={category.id} value={category.slug}>{category.name}</option>)}</select></label>
        <fieldset><legend>Price range</legend><div className="price-inputs"><label><span className="visually-hidden">Minimum price</span><input name="minPrice" type="number" min="0" max="100000" step="0.01" placeholder="Min $" defaultValue={filters.minPrice} /></label><span>to</span><label><span className="visually-hidden">Maximum price</span><input name="maxPrice" type="number" min="0" max="100000" step="0.01" placeholder="Max $" defaultValue={filters.maxPrice} /></label></div></fieldset>
        <label>Minimum rating<select name="minRating" defaultValue={filters.minRating ?? ""}><option value="">Any rating</option>{[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating}+ stars</option>)}</select></label>
        <label>Sort by<select name="sort" defaultValue={filters.sort}><option value="newest">Newest</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option><option value="rating">Top rated</option></select></label>
        <button className="store-button filter-submit">Show {result.total} finds</button>
      </form></aside>
      <section className="catalog-results" aria-label="Product results"><div className="results-toolbar"><p><strong>{result.total}</strong> {result.total === 1 ? "find" : "finds"}{filters.q ? <> for <strong>“{filters.q}”</strong></> : null}</p><span>Page {result.page} of {result.totalPages}</span></div>
        <ProductGrid products={result.products} />
        {result.totalPages > 1 && <nav className="pagination" aria-label="Product pages">
          {result.page > 1 ? <Link href={pageHref(filters, result.page - 1)}>← Previous</Link> : <span className="disabled-page">← Previous</span>}
          <span>{result.page} / {result.totalPages}</span>
          {result.page < result.totalPages ? <Link href={pageHref(filters, result.page + 1)}>Next →</Link> : <span className="disabled-page">Next →</span>}
        </nav>}
      </section>
    </div>
  </main><SiteFooter /></>;
}
