export default function ProductsLoading() {
  return <main className="store-wrap products-page" aria-busy="true" aria-label="Loading products">
    <div className="skeleton-line skeleton-title" /><div className="skeleton-line skeleton-subtitle" />
    <div className="catalog-layout"><aside className="skeleton-filter"><div className="skeleton-line" /><div className="skeleton-line" /><div className="skeleton-line" /><div className="skeleton-line" /></aside>
      <div className="skeleton-grid">{Array.from({ length: 8 }, (_, index) => <div className="skeleton-product" key={index}><div className="skeleton-image" /><div className="skeleton-line" /><div className="skeleton-line short" /></div>)}</div>
    </div>
  </main>;
}
