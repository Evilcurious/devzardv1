import { useEffect } from 'react';
import { useContent } from '../cms/context';
import { SiteLink } from '../lib/navigation';
import { ChatPanel } from '../components/ChatPanel';
import { Icon, Reveal, SectionLabel } from '../components/ui';

/**
 * Devzard Chatbot — the product page.
 *
 * Two halves, both for the visitor: the assistant itself (a real chat with
 * Devzard AI, stored server-side) and the case for putting one on a website —
 * what it does, why it pays for itself, and how the team wires it in.
 *
 * The message limit and the admin/API side are deliberately not described
 * here: those are operator settings, documented in the admin panel and the
 * README.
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

const REASONS = [
  {
    icon: 'clock' as const,
    title: 'Answers at 2 a.m.',
    text: 'Visitors arrive after hours. A chat assistant greets them, answers the obvious questions and keeps the serious ones warm until the team is back.',
  },
  {
    icon: 'target' as const,
    title: 'Qualifies, not just chats',
    text: 'A form takes a name and a message. Devzard AI asks what they are building, when, and what it is worth — so every lead arrives with context.',
  },
  {
    icon: 'users' as const,
    title: 'Sounds like your team',
    text: 'It is trained on your services, your work and your tone. Visitors get a straight answer, not a generic bot reading a FAQ page.',
  },
  {
    icon: 'bolt' as const,
    title: 'A shorter path to a call',
    text: 'The assistant ends every good conversation with one clear next step: the contact form, an email, or a call. Deal flow stops leaking.',
  },
];

const STEPS = [
  { n: '01', title: 'Tell us about the business', text: 'Your services, the questions visitors always ask, the tone you want.' },
  { n: '02', title: 'We train and style it', text: 'The assistant is loaded with your material and tuned to answer in your voice — short, specific, on brand.' },
  { n: '03', title: 'We wire it into the site', text: 'The widget sits in the corner of your site and saves every conversation for the team.' },
  { n: '04', title: 'You keep the conversations', text: 'Qualified leads reach your inbox. The assistant never replaces a real conversation, it starts one.' },
];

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
              An AI assistant for your website — <strong>like ChatGPT, trained on your business</strong>. It answers
              visitors in seconds, asks the questions a form never does, and hands the good conversations to your
              team. Try it on this page, or ask it what one could do for your business.
            </p>
          </div>
        </div>
      </div>

      {/* The live chat, front and centre: talk to Devzard AI about the product. */}
      <div className="container chatbot-live-wrap">
        <div className="chatbot-live-head">
          <span className="chatbot-live-dot" aria-hidden="true" />
          <div>
            <h2>Talk to Devzard AI</h2>
            <p>Ask it anything about the product, or what one would look like on your site. It is the real assistant, not a screenshot.</p>
          </div>
        </div>
        <div className="chatbot-live-grid">
          <div className="chatbot-live-chat"><ChatPanel /></div>
          <div className="chatbot-live-notes">
            {[
              { icon: 'spark' as const, label: 'ChatGPT-class answers', copy: 'The same kind of assistant you use daily — pointed at your business.' },
              { icon: 'target' as const, label: 'Qualifies in a few questions', copy: 'Stage, timeline, scope — captured before a human replies.' },
              { icon: 'database' as const, label: 'Every conversation saved', copy: 'The team sees the transcript, the visitor picks up where they left off.' },
            ].map(note => (
              <div className="chatbot-live-note" key={note.label}>
                <Icon name={note.icon} size={15} />
                <div><strong>{note.label}</strong><p>{note.copy}</p></div>
              </div>
            ))}
            <div className="chatbot-live-cta">
              <p>Want one on your website?</p>
              <SiteLink href="/#contact" className="button button-primary">Talk to Devzard<Icon name="arrow" size={15} /></SiteLink>
            </div>
          </div>
        </div>
      </div>

      <div className="container chatbot-under-wrap">
        <Reveal className="chatbot-section-head">
          <SectionLabel>Why a website chatbot</SectionLabel>
          <h2>A visitor who leaves silently is a lead you never had.</h2>
          <p>
            Most people who visit a business site never fill in a form. A chat assistant meets them where they are,
            answers the question they came for, and starts a conversation that would otherwise not have happened.
          </p>
        </Reveal>

        <div className="chatbot-reasons">
          {REASONS.map((reason, index) => (
            <Reveal className="chatbot-reason" key={reason.title} delay={index * 70}>
              <span className="chatbot-reason-icon"><Icon name={reason.icon} size={17} /></span>
              <h3>{reason.title}</h3>
              <p>{reason.text}</p>
            </Reveal>
          ))}
        </div>

        <Reveal className="chatbot-section-head is-tight">
          <SectionLabel>How to integrate it</SectionLabel>
          <h2>From first call to a live assistant.</h2>
          <p>The team handles the wiring. You bring the business knowledge; Devzard builds, trains and connects the assistant to your site.</p>
        </Reveal>

        <div className="chatbot-steps-grid">
          {STEPS.map((step, index) => (
            <Reveal className="chatbot-step-card" key={step.n} delay={index * 60}>
              <span className="mono">{step.n}</span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </Reveal>
          ))}
        </div>

        <Reveal className="chatbot-cta">
          <div>
            <SectionLabel>Devzard Chatbot</SectionLabel>
            <h2>Put an assistant on your website.</h2>
            <p>Tell the team about your business and we will show you what Devzard AI would say, and how quickly it could be live.</p>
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
