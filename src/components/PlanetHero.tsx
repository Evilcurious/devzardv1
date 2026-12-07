import { useContent } from '../cms/context';
import { SiteLink } from '../lib/navigation';
import { Icon, SectionLabel } from './ui';
import { RaysField } from './RaysField';

/** Dramatic 3D brand-art hero with ambient, time-based motion (never scroll-driven). */
export function PlanetHero() {
  const { content } = useContent();
  const home = content.homepage;
  return (
    <section className="devzard-hero" aria-labelledby="planet-hero-title">
      <div className="devzard-hero-corner-label"><SectionLabel>DEVZARD / DIGITAL SYSTEMS</SectionLabel></div>
      <div className="devzard-hero-art" aria-hidden="true">
        <RaysField />
        <div className="devzard-hero-sculpture" aria-hidden="true"><span className="sculpture-core" /><span className="sculpture-orbit sculpture-orbit-a" /><span className="sculpture-orbit sculpture-orbit-b" /><span className="sculpture-orbit sculpture-orbit-c" /><span className="sculpture-satellite sculpture-satellite-a" /><span className="sculpture-satellite sculpture-satellite-b" /></div>
        <span className="devzard-art-grid" />
      </div>
      <div className="container devzard-hero-content">
        <div className="devzard-hero-copy">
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
