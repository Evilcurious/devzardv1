import { useContent } from '../cms/context';
import type { CmsProduct } from '../cms/types';

const FRAME_LABELS = ['Product overview', 'Designed around real workflows', 'Clear operational visibility', 'Made for the people using it', 'Built to grow with your business'];

/** Scroll-stacked product artwork; uploaded gallery assets automatically replace the editorial placeholders. */
export function ProductGallery({ product }: { product: CmsProduct }) {
  const { imageUrl } = useContent();
  const uploaded = (product.galleryImageIds || []).map(imageUrl).filter(Boolean).slice(0, 5);
  const cover = imageUrl(product.imageId);
  const images = uploaded.length ? uploaded : cover ? [cover] : [];
  const count = Math.max(images.length, 4);

  return <div className="product-story-stack" aria-label={`${product.name} product gallery`}>
    {Array.from({ length: count }, (_, index) => {
      const image = images[index] || (images.length === 1 ? images[0] : '');
      return <article className={`product-story-card product-story-card-${index % 5}`} key={`${product.id}-story-${index}`} style={{ zIndex: index + 1 }}>
        {image ? <img src={image} alt={`${product.name} — ${FRAME_LABELS[index % FRAME_LABELS.length]}`} loading={index > 1 ? 'lazy' : 'eager'} /> : <div className="product-story-art" aria-hidden="true"><span className="story-orbit" /><span className="story-window"><i /><i /><i /><b /><b /><b /></span><span className="story-glow" /></div>}
        <div className="product-story-caption"><span className="mono">{String(index + 1).padStart(2, '0')} / {product.category || 'DEVZARD PRODUCT'}</span><h3>{FRAME_LABELS[index % FRAME_LABELS.length]}</h3><p>{product.name}</p></div>
      </article>;
    })}
  </div>;
}
