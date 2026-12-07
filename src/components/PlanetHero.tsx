import { useContent } from '../cms/context';
import { SiteLink } from '../lib/navigation';
import { Icon, SectionLabel } from './ui';

/** Dramatic 3D brand-art hero with ambient, time-based motion (never scroll-driven). */
export function PlanetHero() {
  const { content } = useContent();
  const home = content.homepage;
  return (
    <section className="devzard-hero" aria-labelledby="planet-hero-title" onPointerMove={(event) => {
      const bounds = event.currentTarget.getBoundingClientRect();
      event.currentTarget.style.setProperty('--pointer-x', `${event.clientX - bounds.left}px`);
      event.currentTarget.style.setProperty('--pointer-y', `${event.clientY - bounds.top}px`);
    }}>
      <div className="devzard-hero-art" aria-hidden="true">
        <div className="devzard-hero-art-inner"><img src="/images/devzard-hero-monogram.png" alt="" /></div>
        <span className="devzard-art-glint" />
        <span className="devzard-art-grid" />
        <span className="devzard-hero-ribbons" />
      </div>
      <div className="container devzard-hero-content">
        <div className="devzard-hero-copy">
          <SectionLabel>DEVZARD / DIGITAL SYSTEMS</SectionLabel>
          <p className="devzard-hero-brand">{home.heroBrand}<span>.</span></p>
          <h1 id="planet-hero-title">{home.heroHeadline}<br /><span>{home.heroHeadlineAccent}</span></h1>
          <p className="devzard-hero-lede">{home.heroSubtitle}</p>
          <div className="devzard-hero-actions">
            <SiteLink href={home.heroCtaLink} className="button button-primary">{home.heroCta}<Icon name="arrow" size={16} /></SiteLink>
            <SiteLink href={home.heroSecondaryLink} className="button button-quiet">{home.heroSecondary}<Icon name="arrow-down" size={15} /></SiteLink>
          </div>
          <div className="devzard-hero-signature mono"><span><i /> INDEPENDENT SOFTWARE STUDIO</span><span>PK / WORLDWIDE</span></div>
        </div>
      </div>
      <span className="devzard-hero-index mono" aria-hidden="true">DZ — 001&nbsp;&nbsp; / &nbsp;&nbsp;BUILT TO MOVE</span>
    </section>
  );
}
