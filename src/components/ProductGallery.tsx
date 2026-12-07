import { useEffect, useRef, useState } from 'react';
import { useContent } from '../cms/context';
import type { CmsProduct } from '../cms/types';

const FRAME_LABELS = ['Product overview', 'Designed around real workflows', 'Clear operational visibility', 'Made for the people using it', 'Built to grow with your business'];

/** One pinned product canvas crossfades through uploaded images, then reunites them as a single overview. */
export function ProductGallery({ product }: { product: CmsProduct }) {
  const { imageUrl } = useContent();
  const gallery = (product.galleryImageIds || []).map(imageUrl).filter(Boolean).slice(0, 5);
  const cover = imageUrl(product.imageId) || (product.id === 'PRODUCT_002' ? '/images/devzard-chatbot-product-cover.png' : '');
  const images = gallery.length ? gallery : cover ? [cover] : [];
  const slideCount = images.length || 4;
  const [active, setActive] = useState(0);
  const stepsRef = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      const visible = entries.filter(entry => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible) setActive(Number((visible.target as HTMLElement).dataset.galleryIndex));
    }, { threshold: [0.15, 0.35, 0.6], rootMargin: '-15% 0px -35% 0px' });
    stepsRef.current.forEach(step => { if (step) observer.observe(step); });
    return () => observer.disconnect();
  }, [slideCount]);

  const isComposite = active === slideCount;
  const currentImage = images[active];
  const title = isComposite ? 'One product. One connected system.' : FRAME_LABELS[active % FRAME_LABELS.length];

  return <section className="product-story-sequence" aria-label={`${product.name} product gallery`}>
    <div className={`product-story-stage${isComposite ? ' is-composite' : ''}`} aria-live="polite">
      {isComposite ? (
        <div className={`product-story-composite tiles-${Math.max(images.length, 4)}`}>
          {(images.length ? images : Array.from({ length: 4 }, () => '')).map((image, index) => image
            ? <img src={image} alt={`${product.name} gallery view ${index + 1}`} key={`${product.id}-all-${index}`} />
            : <div className={`story-composite-placeholder story-tone-${index % 4}`} key={`${product.id}-all-${index}`}><span className="mono">{String(index + 1).padStart(2, '0')} / {product.category || 'DEVZARD'}</span><i /><b /><b /><b /></div>)}
        </div>
      ) : currentImage ? (
        <img key={active} className="product-story-active-image" src={currentImage} alt={`${product.name} — ${title}`} />
      ) : (
        <div className={`product-story-art story-tone-${active % 4}`} aria-hidden="true"><span className="story-orbit" /><span className="story-window"><i /><i /><i /><b /><b /><b /></span><span className="story-glow" /></div>
      )}
      <div className="product-story-caption"><span className="mono">{isComposite ? 'DEVZARD / PRODUCT OVERVIEW' : `${String(active + 1).padStart(2, '0')} / ${product.category || 'DEVZARD PRODUCT'}`}</span><h3>{title}</h3><p>{product.name}</p></div>
      <div className="product-story-progress" aria-hidden="true">
        {Array.from({ length: slideCount + 1 }, (_, index) => <span className={active === index ? 'is-active' : ''} key={index} />)}
      </div>
    </div>
    <div className="product-story-steps" aria-hidden="true">
      {Array.from({ length: slideCount + 1 }, (_, index) => <div className="product-story-step" data-gallery-index={index} ref={node => { stepsRef.current[index] = node; }} key={`${product.id}-step-${index}`} />)}
    </div>
  </section>;
}
