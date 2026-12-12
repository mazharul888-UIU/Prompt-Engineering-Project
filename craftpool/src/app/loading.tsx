import { SiteNav } from "@/components/store/site-nav";

export default function HomeLoading() {
  return <><SiteNav /><main className="store-wrap home-loading" aria-busy="true" aria-label="Loading CraftPool">
    <div className="home-loading-copy"><div className="skeleton-line short" /><div className="skeleton-line skeleton-title" /><div className="skeleton-line skeleton-title second" /><div className="skeleton-line" /><div className="skeleton-line short" /><div className="skeleton-line skeleton-button" /></div>
    <div className="skeleton-image home-loading-image" />
  </main></>;
}
