import { useContent } from '../cms/context';
import { SiteLink } from '../lib/navigation';
import { Icon, SectionLabel } from './ui';
import { ChatPanel } from './ChatPanel';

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
          <h1 id="planet-hero-title" className="devzard-hero-headline-one-line">{home.heroHeadline}{' '}<span>{home.heroHeadlineAccent}</span></h1>
          <p className="devzard-hero-lede">{home.heroSubtitle}</p>
          <ul className="devzard-hero-points">
            <li><i />Websites and ecommerce that move people to action</li>
            <li><i />Business systems built around real workflows</li>
            <li><i />AI and automation with a practical purpose</li>
          </ul>
          <div className="devzard-hero-actions">
            <SiteLink href={home.heroCtaLink} className="button button-primary">{home.heroCta}<Icon name="arrow" size={16} /></SiteLink>
            <SiteLink href={home.heroSecondaryLink} className="button button-quiet">{home.heroSecondary}<Icon name="arrow-down" size={15} /></SiteLink>
          </div>
          <div className="devzard-hero-signature mono"><span><i /> INDEPENDENT SOFTWARE STUDIO</span><span>PK / WORLDWIDE</span></div>
        </div>
        <div className="devzard-hero-chat">
          <div className="hero-chat-windowbar"><span><i /><i /><i /></span><b>DEVZARD / AI ASSISTANT</b><em><i />LIVE</em></div>
          <ChatPanel compact />
          <p className="hero-chat-caption mono">ASK ABOUT YOUR NEXT DIGITAL PRODUCT</p>
        </div>
      </div>
      <span className="devzard-hero-index mono" aria-hidden="true">DZ — 001&nbsp;&nbsp; / &nbsp;&nbsp;BUILT TO MOVE</span>
    </section>
  );
}
