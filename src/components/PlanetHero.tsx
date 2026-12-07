import { useContent } from '../cms/context';
import { SiteLink } from '../lib/navigation';
import { Icon, SectionLabel } from './ui';

/** A self-contained, ambient orbital scene. Its motion is time-based, never scroll-driven. */
export function PlanetHero() {
  const { content } = useContent();
  const home = content.homepage;
  return (
    <section className="planet-hero" aria-labelledby="planet-hero-title">
      <div className="planet-hero-grid" aria-hidden="true" />
      <div className="container planet-hero-inner">
        <div className="planet-hero-copy">
          <SectionLabel>DEVZARD / SYSTEM</SectionLabel>
          <p className="planet-wordmark">{home.heroBrand}<span>.</span></p>
          <h1 id="planet-hero-title">{home.heroHeadline}<br /><span>{home.heroHeadlineAccent}</span></h1>
          <p className="planet-hero-lede">{home.heroSubtitle}</p>
          <div className="planet-hero-actions">
            <SiteLink href={home.heroCtaLink} className="button button-primary">{home.heroCta}<Icon name="arrow" size={16} /></SiteLink>
            <SiteLink href={home.heroSecondaryLink} className="button button-quiet">{home.heroSecondary}<Icon name="arrow-down" size={15} /></SiteLink>
          </div>
        </div>
        <div className="planet-scene" role="img" aria-label="A softly animated planetary system with orbiting planets">
          <div className="planet-stars" aria-hidden="true" />
          <div className="planet-sun-halo" aria-hidden="true" />
          <div className="planet-sun" aria-hidden="true"><i /><b /><em /></div>
          <div className="planet-orbit orbit-one" aria-hidden="true"><i className="orbit-body body-one" /></div>
          <div className="planet-orbit orbit-two" aria-hidden="true"><i className="orbit-body body-two" /></div>
          <div className="planet-orbit orbit-three" aria-hidden="true"><i className="orbit-body body-three" /></div>
          <div className="planet-orbit orbit-four" aria-hidden="true"><i className="orbit-body body-four" /></div>
          <span className="planet-signal signal-a" aria-hidden="true" />
          <span className="planet-signal signal-b" aria-hidden="true" />
          <span className="planet-corner planet-corner-a" aria-hidden="true" />
          <span className="planet-corner planet-corner-b" aria-hidden="true" />
          <span className="planet-caption mono" aria-hidden="true">IDEAS IN MOTION / DEVZARD SYSTEMS</span>
          <span className="planet-coordinate mono" aria-hidden="true">31°32′N&nbsp; 74°20′E</span>
        </div>
      </div>
    </section>
  );
}
