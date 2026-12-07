import { useEffect } from 'react';
import { useContent } from '../cms/context';
import { SiteLink } from '../lib/navigation';
import { ChatPanel } from '../components/ChatPanel';
import { Icon, Reveal, SectionLabel } from '../components/ui';

/**
 * Devzard Chatbot — the product page.
 *
 * One section, one chat: the assistant itself, live, in the page. No demo
 * dashboard, no sample metrics; every message here is a real conversation
 * stored in Postgres (3 per visitor per 24 hours, enforced server-side).
 */

/** `/products` links here; case pages deep-link the live chat with ?chat=1. */
export function openChatFromQuery() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('chat') !== '1') return;
  window.setTimeout(() => document.querySelector<HTMLButtonElement>('.dz-chat-fab')?.click(), 900);
  params.delete('chat');
  const query = params.toString();
  window.history.replaceState({}, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
}

export default function ChatbotDashboardPage() {
  const { content } = useContent();
  useEffect(() => { openChatFromQuery(); }, []);
  return (
    <div className="products-page chatbot-page">
      <div className="cta-grid" aria-hidden="true" />
      <div className="container chatbot-intro">
        <SiteLink className="back-link" href="/products"><Icon name="arrow-left" size={15} />All products</SiteLink>
        <div className="chatbot-product-head">
          <div className="chatbot-product-mark" aria-hidden="true"><Icon name="spark" size={24} /></div>
          <div>
            <SectionLabel>DEVZARD / PRODUCT_003</SectionLabel>
            <h1>Devzard Chatbot<span className="chatbot-title-dot">.</span></h1>
            <p className="chatbot-lede">
              The assistant that turns a visit into a conversation. It answers from your own OpenAI-compatible
              key with a <strong>3-message allowance per visitor every 24 hours</strong>, keeps every transcript
              saved, and hands the good leads to your team.
            </p>
          </div>
        </div>
      </div>

      <div className="container chatbot-console-wrap">
        <div className="chatbot-console-chat"><ChatPanel /></div>

        <aside className="chatbot-console-side">
          <div className="chatbot-side-card">
            <span className="chatbot-side-label"><Icon name="lock" size={12} />Connect a provider</span>
            <h2>Add the API key once. It never touches the browser.</h2>
            <ol className="chatbot-steps">
              <li><span>01</span><p>Open <a href="/admin/chatbot">Admin → Devzard AI</a> with the site admin account.</p></li>
              <li><span>02</span><p>Pick OpenAI, OpenRouter, Groq, Together or Custom, then enter the base URL, model and key.</p></li>
              <li><span>03</span><p>Press <em>Test connection</em>, save, and the assistant answers here immediately.</p></li>
            </ol>
            <a className="chatbot-side-link" href="/admin/chatbot">Open the admin panel<Icon name="arrow" size={13} /></a>
          </div>

          <div className="chatbot-side-card is-quiet">
            <span className="chatbot-side-label"><Icon name="database" size={12} />Saved server-side</span>
            <p className="chatbot-side-copy">
              Every message is stored against an HttpOnly visitor cookie, so the transcript and the remaining
              allowance survive a reload, a new tab, or a visit tomorrow.
            </p>
            <div className="chatbot-meta-row"><span>Limit</span><strong>3 / 24 h · enforced by the API</strong></div>
            <div className="chatbot-meta-row"><span>Storage</span><strong>Supabase Postgres</strong></div>
            <div className="chatbot-meta-row"><span>Inbox</span><strong>Admin → Devzard AI → conversations</strong></div>
          </div>
        </aside>
      </div>

      <div className="container chatbot-under-wrap">
        <div className="chatbot-under">
          <Reveal className="chatbot-feature">
            <Icon name="spark" size={18} />
            <h2>Your tone, your answers.</h2>
            <p>Give it your services, your work and your voice. It replies with specifics, not a script.</p>
          </Reveal>
          <Reveal className="chatbot-feature" delay={80}>
            <Icon name="lock" size={18} />
            <h2>Any provider, one key.</h2>
            <p>OpenAI, OpenRouter, Groq, Together or your own gateway — configured in the admin panel, no redeploy.</p>
          </Reveal>
          <Reveal className="chatbot-feature" delay={160}>
            <Icon name="clock" size={18} />
            <h2>Fair by design.</h2>
            <p>Three messages per visitor every 24 hours. Enough to qualify a lead, never enough to replace a call.</p>
          </Reveal>
        </div>

        <Reveal className="chatbot-cta">
          <div>
            <SectionLabel>Devzard Chatbot</SectionLabel>
            <h2>Chatbot integration for your website.</h2>
            <p>Connect it to your own key and let it work the site while you build. Want it wired into your stack? The team can set it up end to end.</p>
          </div>
          <div className="chatbot-cta-actions">
            <SiteLink href="/#contact" className="button button-primary">Talk to the team<Icon name="arrow" size={16} /></SiteLink>
            <a href={`mailto:${content.settings.email}?subject=${encodeURIComponent('Devzard Chatbot')}`} className="text-link">Email {content.settings.email}<Icon name="arrow-up" size={14} /></a>
          </div>
        </Reveal>
      </div>
    </div>
  );
}
