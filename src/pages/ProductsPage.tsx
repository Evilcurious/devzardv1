import { useContent } from '../cms/context';
import { SiteLink } from '../lib/navigation';
import { Icon, Reveal, SectionLabel } from '../components/ui';

const labels: Record<string, string> = {
  coming_soon: 'COMING SOON',
  available: 'AVAILABLE',
  maintenance: 'MAINTENANCE',
  archived: 'ARCHIVED',
};

const details: Record<string, string> = {
  coming_soon: 'IN DEVELOPMENT / DETAILS ON REQUEST',
  available: 'AVAILABLE / CONTACT FOR ACCESS',
  maintenance: 'TEMPORARILY UNAVAILABLE',
  archived: 'ARCHIVED',
};

export default function ProductsPage() {
  const { content, imageUrl } = useContent();
  const products = content.products.filter(item => item.published && item.status !== 'archived').sort((a, b) => a.order - b.order);
  const available = products.some(item => item.status === 'available');

  return (
    <div className="products-page">
      <div className="cta-grid" aria-hidden="true" />
      <div className="container products-inner">
        <SiteLink className="back-link" href="/"><Icon name="arrow-left" size={15} />Back to Devzard</SiteLink>
        <header className="products-hero">
          <SectionLabel>DEVZARD / PRODUCTS</SectionLabel>
          <h1>Products</h1>
          <p className="products-lede">{available ? 'Explore available business systems from Devzard and see what we’re building next. Each product below shows its current status.' : 'Explore the business systems we’re developing at Devzard. Each product below shows its current status.'}</p>
          <p className="products-note mono">{products.length} PUBLISHED PRODUCT{products.length === 1 ? '' : 'S'} / {available ? 'AVAILABLE & IN DEVELOPMENT' : 'IN DEVELOPMENT'}</p>
        </header>

        {products.length === 0 ? (
          <div className="products-empty"><h3>More products are on the way.</h3><p>We’re preparing our next business systems. Talk to us about a custom solution in the meantime.</p><SiteLink href="/#contact" className="button button-primary">Start a Project<Icon name="arrow" size={17} /></SiteLink></div>
        ) : (
          <div className="products-grid">
            {products.map((product, index) => (
              <Reveal className="product-card" key={product.id} delay={index * 90}>
                {imageUrl(product.imageId) && <img className="product-card-image" src={imageUrl(product.imageId)} alt="" />}
                <div className="product-card-top">
                  <span className="mono">{product.category || 'DEVZARD PRODUCT'}</span>
                  <span className="product-status"><i className="status-dot" />{labels[product.status] || product.status}</span>
                </div>
                <h2>{product.name}</h2>
                <p>{product.description}</p>
                {product.pricing && <p className="product-price">{product.pricing}</p>}
                {(product.demoUrl || (product.status === 'available' && product.productUrl)) && (
                  <div className="product-card-actions">
                    {product.demoUrl && <a className="text-link" href={product.demoUrl} target="_blank" rel="noopener noreferrer">Try the demo<Icon name="external" size={14} /></a>}
                    {product.status === 'available' && product.productUrl && <a className="text-link" href={product.productUrl} target="_blank" rel="noopener noreferrer">Visit product<Icon name="external" size={14} /></a>}
                  </div>
                )}
                <span className="product-card-meta mono">{product.demoUrl ? 'DEMO AVAILABLE' : details[product.status] || 'DETAILS ON REQUEST'}</span>
              </Reveal>
            ))}
          </div>
        )}

        <Reveal className="products-next">
          <div>
            <h2>Need business software now?</h2>
            <p>Our own products are growing. In the meantime, we build the same kind of systems custom — around your exact workflows.</p>
          </div>
          <div className="products-actions">
            <SiteLink href="/#contact" className="button button-primary">Start a Project<Icon name="arrow" size={17} /></SiteLink>
            <SiteLink href="/#services" className="text-link">Explore our services<Icon name="arrow" size={15} /></SiteLink>
          </div>
        </Reveal>
      </div>
    </div>
  );
}
