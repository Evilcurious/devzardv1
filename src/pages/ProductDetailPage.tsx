import { useContent } from '../cms/context';
import { SiteLink } from '../lib/navigation';
import { Icon, SectionLabel } from '../components/ui';
import { ProductGallery } from '../components/ProductGallery';

export default function ProductDetailPage({ productId }: { productId: string }) {
  const { content } = useContent();
  const product = content.products.find(item => item.id === productId && item.published && item.status !== 'archived');
  if (!product) return <div className="container product-detail-missing"><SectionLabel>DEVZARD / PRODUCTS</SectionLabel><h1>Product not found.</h1><SiteLink href="/products" className="text-link">Back to products<Icon name="arrow-left" size={15} /></SiteLink></div>;
  return <div className="product-detail-page">
    <div className="container product-detail-inner">
      <SiteLink className="back-link" href="/products"><Icon name="arrow-left" size={15} />All products</SiteLink>
      <header className="product-detail-heading"><SectionLabel>{product.category || 'DEVZARD PRODUCT'} / {product.id}</SectionLabel><h1>{product.name}<span>.</span></h1><p>{product.description}</p>{product.pricing && <div className="product-detail-price">{product.pricing}</div>}<SiteLink href="/#contact" className="button button-primary">Talk to Devzard<Icon name="arrow" size={15} /></SiteLink></header>
      <div className="product-gallery-heading"><SectionLabel>PRODUCT / IN FOCUS</SectionLabel><p>Scroll to explore the product.</p></div>
      <ProductGallery product={product} />
    </div>
  </div>;
}
