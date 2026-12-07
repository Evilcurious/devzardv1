import { useContent } from '../cms/context';
import { SiteLink } from '../lib/navigation';
import { Icon, SectionLabel } from './ui';

/** Dramatic 3D brand-art hero with ambient, time-based motion (never scroll-driven). */
export function PlanetHero() {
  const { content } = useContent();
  const home = content.homepage;
  return (
    <section className="devzard-hero" aria-labelledby="planet-hero-title">
      <div className="devzard-hero-corner-label"><SectionLabel>DEVZARD / DIGITAL SYSTEMS</SectionLabel></div>
      <div className="devzard-hero-art" aria-hidden="true"><span className="devzard-art-grid" /><span className="devzard-nebula" /></div>
      <div className="container devzard-hero-content">
        <div className="devzard-hero-copy">
          <SectionLabel>INDEPENDENT DIGITAL STUDIO</SectionLabel>
          <p className="devzard-hero-brand">{home.heroBrand}<span>.</span></p>
          <h1 id="planet-hero-title">{home.heroHeadline}<br /><span>{home.heroHeadlineAccent}</span></h1>
          <p className="devzard-hero-lede">{home.heroSubtitle}</p>
          <div className="devzard-hero-actions">
            <SiteLink href={home.heroCtaLink} className="button button-primary">{home.heroCta}<Icon name="arrow" size={16} /></SiteLink>
            <SiteLink href={home.heroSecondaryLink} className="button button-quiet">{home.heroSecondary}<Icon name="arrow-down" size={15} /></SiteLink>
          </div>
          <div className="devzard-hero-signature mono"><span><i /> INDEPENDENT SOFTWARE STUDIO</span><span>PK / WORLDWIDE</span></div>
        </div>
        <div className="devzard-planet-stage" aria-label="Devzard services orbiting the Devzard monogram">
          <span className="planet-star planet-star-a" /><span className="planet-star planet-star-b" /><span className="planet-star planet-star-c" />
          <div className="devzard-planet-glow" />
          <div className="devzard-planet-ring planet-ring-a" /><div className="devzard-planet-ring planet-ring-b" /><div className="devzard-planet-ring planet-ring-c" />
          <div className="devzard-planet-body"><img src="/images/devzard-hero-monogram.png" alt="" /></div>
          <span className="planet-service planet-service-web">Websites <i>01</i></span>
          <span className="planet-service planet-service-commerce">Ecommerce <i>02</i></span>
          <span className="planet-service planet-service-systems">Business systems <i>03</i></span>
          <span className="planet-service planet-service-ai">AI & automation <i>04</i></span>
          <span className="planet-coordinate mono">DEVZARD / ORBITAL SYSTEM 01</span>
        </div>
      </div>
      <span className="devzard-hero-index mono" aria-hidden="true">DZ — 001&nbsp;&nbsp; / &nbsp;&nbsp;BUILT TO MOVE</span>
    </section>
  );
}
