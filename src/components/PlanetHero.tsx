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
        <div className="devzard-planet-stage" role="img" aria-label="Animated Devzard service system with website, ecommerce, business systems and AI automation">
          <div className="devzard-visual-panel" aria-hidden="true">
            <div className="visual-panel-top"><span><i /><i /><i /></span><b>DEVZARD / SYSTEMS</b><em>LIVE</em></div>
            <div className="visual-mini-card visual-lead-card"><span className="mono">NEW ENQUIRY</span><strong>Website project</strong><small><i />QUALIFIED</small><div className="visual-progress"><i /></div></div>
            <div className="visual-mini-card visual-stats-card"><span className="mono">WORKFLOW / 7D</span><div className="visual-bars"><i /><i /><i /><i /><i /><i /><i /></div><small>Systems shipped <b>+32%</b></small></div>
            <div className="visual-mini-card visual-activity-card"><span className="visual-avatar">DZ</span><div><strong>Workflow automated</strong><small>Lead follow-up · just now</small></div></div>
          </div>
          <span className="planet-star planet-star-a" /><span className="planet-star planet-star-b" /><span className="planet-star planet-star-c" />
          <div className="devzard-planet-glow" />
          <div className="devzard-reference-orbits" aria-hidden="true"><i className="reference-orbit reference-orbit-a" /><i className="reference-orbit reference-orbit-b" /><i className="reference-orbit reference-orbit-c" /><b className="reference-node reference-node-a" /><b className="reference-node reference-node-b" /><b className="reference-node reference-node-c" /><b className="reference-node reference-node-d" /></div>
          <div className="devzard-planet-crystal" aria-hidden="true"><span className="crystal-facet crystal-facet-a" /><span className="crystal-facet crystal-facet-b" /><span className="crystal-facet crystal-facet-c" /><span className="crystal-facet crystal-facet-d" /><span className="crystal-light-streak" /><img src="/images/devzard-hero-monogram.png" alt="" /></div>
          <span className="planet-service planet-service-web">Web development <i>01</i></span>
          <span className="planet-service planet-service-commerce">Ecommerce <i>02</i></span>
          <span className="planet-service planet-service-systems">Business systems <i>03</i></span>
          <span className="planet-service planet-service-ai">AI & automation <i>04</i></span>
          <span className="planet-service planet-service-ux">UI / UX design <i>05</i></span>
          <span className="planet-service planet-service-integrations">API integrations <i>06</i></span>
          <div className="visual-chat-card" aria-hidden="true"><div className="visual-chat-head"><i />DEVZARD AI <span>ONLINE</span></div><p>Can you follow up with new enquiries?</p><strong>Done — follow-up flow is active.</strong></div>
          <span className="planet-coordinate mono">DEVZARD / ORBITAL SYSTEM 01</span>
        </div>
      </div>
      <span className="devzard-hero-index mono" aria-hidden="true">DZ — 001&nbsp;&nbsp; / &nbsp;&nbsp;BUILT TO MOVE</span>
    </section>
  );
}
