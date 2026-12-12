export default function ProductDetailLoading() {
  return <main className="store-wrap detail-page" aria-busy="true" aria-label="Loading product">
    <div className="skeleton-line skeleton-subtitle" /><div className="detail-layout"><div className="skeleton-image detail-skeleton-image" /><div className="detail-skeleton-copy"><div className="skeleton-line short" /><div className="skeleton-line skeleton-title" /><div className="skeleton-line" /><div className="skeleton-line skeleton-price" /><div className="skeleton-line" /><div className="skeleton-line" /></div></div>
  </main>;
}
