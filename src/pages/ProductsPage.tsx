import { useContent } from '../cms/context';
import { SiteLink } from '../lib/navigation';
import { Icon, SectionLabel } from '../components/ui';

/**
 * Products with a page on this site, rather than an external link.
 *
 * PRODEMO_002 links to the product page itself: that page carries the live
 * assistant, so "Try the live demo" lands on the chat rather than bouncing the
 * visitor to the homepage band. ?chat=1 asks the floating widget to open too,
 * which matters on a phone where the page's own panel is below the fold.
 */
const PRODUCT_PAGES: Record<string, string> = { 'PRODUCT_002': '/products/devzard-chatbot' };
const productDetailHref = (id: string) => PRODUCT_PAGES[id] || `/products/detail/${encodeURIComponent(id)}`;
const PRODUCT_DEMOS: Record<string, string> = { 'PRODUCT_002': '/products/devzard-chatbot?chat=1' };
/** Products you can use now, whatever their rollout status says. */
const LIVE_DEMOS = new Set(['PRODUCT_002']);

const labels: Record<string, string> = {
  coming_soon: 'COMING SOON',
  available: 'AVAILABLE',
  maintenance: 'MAINTENANCE',
  archived: 'ARCHIVED',
};

export default function ProductsPage() {
  const { content, imageUrl } = useContent();
  const products = content.products.filter(item => item.published && item.status !== 'archived').sort((a, b) => a.order - b.order);

  return (
    <div className="products-page">
      <div className="cta-grid" aria-hidden="true" />
      <div className="container products-inner">
        <SiteLink className="back-link" href="/"><Icon name="arrow-left" size={15} />Back to Devzard</SiteLink>
        <header className="products-hero">
          <SectionLabel>DEVZARD / PRODUCTS</SectionLabel>
          <h1>Products<span className="products-soon">.</span></h1>
          <p className="products-lede">Explore business products designed to help organizations run smarter. Select a product below to visit its page or launch a demo.</p>
          <p className="products-note mono">{products.length ? 'PUBLISHED PRODUCTS' : 'PRODUCTS IN DEVELOPMENT'}</p>
        </header>
        <div className="products-grid">
          {products.map((product, index) => (
            <article className="product-card" key={product.id}>
              {imageUrl(product.imageId) || product.id === 'PRODUCT_002' ? <SiteLink className="product-card-image-link" href={productDetailHref(product.id)} aria-label={`Learn about ${product.name}`}><img className="product-card-image" src={imageUrl(product.imageId) || '/images/devzard-chatbot-product-cover.png'} alt="" /></SiteLink> : <SiteLink className={`product-card-image-link product-card-preview product-card-preview-${index % 4}`} href={productDetailHref(product.id)} aria-label={`Learn about ${product.name}`}><span className="product-preview-glow" /><span className="product-preview-window"><i /><i /><i /><b /><b /><b /></span><span className="product-preview-orbit" /></SiteLink>}
              <div className="product-card-top">
                <span className="mono">{product.category || product.id}</span>
                <span className="product-status"><i className="status-dot" />{labels[product.status] || product.status}</span>
              </div>
              <h2><SiteLink href={productDetailHref(product.id)}>{product.name}<Icon name="arrow" size={15} /></SiteLink></h2>
              <p>{product.description}</p>
              {product.pricing && <p className="product-price">{product.pricing}</p>}
              <div className="product-card-actions">
                <SiteLink className="text-link" href={productDetailHref(product.id)}>Learn about this product<Icon name="arrow" size={14} /></SiteLink>
                {product.status === 'available' && product.productUrl && (product.productUrl.startsWith('/') ? <SiteLink className="text-link" href={product.productUrl}>Visit product<Icon name="arrow" size={14} /></SiteLink> : <a className="text-link" href={product.productUrl} target="_blank" rel="noopener noreferrer">Visit product<Icon name="external" size={14} /></a>)}
                {PRODUCT_PAGES[product.id] ? (
                  <SiteLink className="text-link" href={PRODUCT_DEMOS[product.id] || PRODUCT_PAGES[product.id]}>Try the live demo<Icon name="arrow" size={14} /></SiteLink>
                ) : product.demoUrl ? (
                  product.demoUrl.startsWith('/') ? <SiteLink className="text-link" href={product.demoUrl}>Try the live demo<Icon name="arrow" size={14} /></SiteLink> : <a className="text-link" href={product.demoUrl} target="_blank" rel="noopener noreferrer">Try the live demo<Icon name="arrow" size={14} /></a>
                ) : null}
              </div>
              <span className="product-card-meta mono">
                {product.status === 'available' ? 'AVAILABLE' : LIVE_DEMOS.has(product.id) ? 'LIVE DEMO · TALK TO IT' : 'NO PUBLIC BETA / DETAILS ON REQUEST'}
              </span>
            </article>
          ))}
        </div>
        <section className="products-next">
          <div>
            <h2>Need business software now?</h2>
            <p>Looking for a product tailored to your business? We build custom systems around your exact workflows.</p>
          </div>
          <div className="products-actions">
            <SiteLink href="/#contact" className="button button-primary">Start a Project<Icon name="arrow" size={17} /></SiteLink>
            <SiteLink href="/#services" className="text-link">Explore our services<Icon name="arrow" size={15} /></SiteLink>
          </div>
        </section>
      </div>
    </div>
  );
}
