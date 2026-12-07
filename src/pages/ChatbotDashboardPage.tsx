import { useEffect, useId, useMemo, useState } from 'react';
import { useContent } from '../cms/context';
import { SiteLink } from '../lib/navigation';
import { Icon, Reveal, SectionLabel, type IconName } from '../components/ui';

/**
 * Devzard Chatbot — the product dashboard and its page.
 *
 * The same workspace shell as the Alwazir demo (sidebar, overview, chart,
 * tables), but every number on it belongs to the chatbot: messages, sessions,
 * messages per visitor, the 3-per-24-hours limit, the admin API key screen and
 * a live conversation inbox. Sample data, labelled as such.
 *
 * `ChatbotDashboard` is used twice: on this product page, and in the homepage
 * band where the old "How it is built" animation used to sit.
 */

type Panel = 'Overview' | 'Conversations' | 'Limits' | 'API keys';
const panels: { label: Panel; icon: IconName }[] = [
  { label: 'Overview', icon: 'grid' },
  { label: 'Conversations', icon: 'mail' },
  { label: 'Limits', icon: 'clock' },
  { label: 'API keys', icon: 'lock' },
];

const SAMPLE_CONVERSATIONS = [
  {
    id: 'CNV-1042',
    name: 'Amira K.',
    initials: 'AK',
    last: 'Can you build a store with a supplier portal?',
    time: '2 min ago',
    messages: 3,
    status: 'Qualified' as const,
  },
  {
    id: 'CNV-1041',
    name: 'Oliver J.',
    initials: 'OJ',
    last: 'What would a dashboard like this cost to maintain?',
    time: '18 min ago',
    messages: 3,
    status: 'Limit reached' as const,
  },
  {
    id: 'CNV-1040',
    name: 'Noor Studio',
    initials: 'NS',
    last: 'We need a booking flow with email confirmations.',
    time: '1 h ago',
    messages: 2,
    status: 'In conversation' as const,
  },
  {
    id: 'CNV-1039',
    name: 'Daniel L.',
    initials: 'DL',
    last: 'Thanks — emailing the brief now.',
    time: '3 h ago',
    messages: 3,
    status: 'Handed to team' as const,
  },
];

const TRANSCRIPT = [
  { role: 'visitor', text: 'Hey — do you build online stores with inventory?' },
  { role: 'ai', text: 'We do. A storefront, product catalog, checkout, orders and an admin workspace connected to the same data. Are you replacing an existing store or starting fresh?' },
  { role: 'visitor', text: 'Starting fresh. Around 120 products.' },
  { role: 'ai', text: 'That scope fits our ecommerce work. The team quotes after a short conversation — want me to pass your details along?' },
];

function Sparkline({ range }: { range: string }) {
  const id = useId().replace(/:/g, '');
  const path = range === '7'
    ? 'M0 120 C30 126 44 92 74 98 S112 130 146 84 S196 96 230 60 S280 70 320 34 S380 52 420 18 S460 30 500 10'
    : range === '90'
      ? 'M0 138 C40 142 52 118 84 122 S128 138 164 108 S212 118 248 82 S300 96 340 60 S396 74 432 38 S470 50 500 12'
      : 'M0 142 C24 145 38 124 62 128 S96 140 124 112 S160 98 186 108 S214 88 240 78 S276 96 306 58 S344 70 370 46 S404 58 432 26 S470 38 500 8';
  return (
    <div className="chatbot-chart" role="img" aria-label={`Illustrative message volume for the last ${range} days, trending upward. Sample data.`}>
      <div className="chart-y"><span>1.2k</span><span>900</span><span>600</span><span>300</span></div>
      <div className="chart-plot">
        <div className="chart-grid"><i /><i /><i /><i /></div>
        <svg viewBox="0 0 500 160" preserveAspectRatio="none">
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#57d7e1" stopOpacity=".2" />
              <stop offset="100%" stopColor="#57d7e1" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={`${path} L500 160 L0 160Z`} fill={`url(#${id})`} />
          <path key={range} className="chart-line" d={path} fill="none" stroke="#67dce7" strokeWidth="2" vectorEffect="non-scaling-stroke" pathLength="1" />
        </svg>
        <div className="chart-x">{(range === '7' ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : range === '90' ? ['Apr 1', 'Apr 15', 'May 1', 'May 15', 'Jun 1', 'Jun 15', 'Jun 30'] : ['Jun 1', 'Jun 5', 'Jun 10', 'Jun 15', 'Jun 20', 'Jun 25', 'Jun 30']).map(label => <span key={label}>{label}</span>)}</div>
      </div>
    </div>
  );
}

/** `/products` links here; DeepHQ-style case pages deep-link the live widget with ?chat=1. */
export function openChatFromQuery() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('chat') !== '1') return;
  window.setTimeout(() => document.querySelector<HTMLButtonElement>('.dz-chat-fab')?.click(), 900);
  params.delete('chat');
  const query = params.toString();
  window.history.replaceState({}, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
}

export function ChatbotDashboard({ compact = false }: { compact?: boolean }) {
  const [panel, setPanel] = useState<Panel>('Overview');
  const [range, setRange] = useState('30');
  const [selected, setSelected] = useState<string>('CNV-1042');
  const [notice, setNotice] = useState('');
  const multiplier = range === '7' ? 0.26 : range === '90' ? 2.62 : 1;
  const conversation = useMemo(() => SAMPLE_CONVERSATIONS.find(item => item.id === selected) ?? SAMPLE_CONVERSATIONS[0], [selected]);

  const toast = (text: string) => {
    setNotice(text);
    window.setTimeout(() => setNotice(''), 3200);
  };

  return (
    <div className={`product-dashboard chatbot-dashboard${compact ? ' dashboard-compact' : ''}`}>
      <div className="browser-bar">
        <div className="window-dots" aria-hidden="true"><i /><i /><i /></div>
        <div className="browser-address"><Icon name="shield" size={11} /><span>admin / devzard-chatbot</span></div>
        <span className="browser-demo"><i className="status-dot" />Interactive demo</span>
      </div>
      <div className="dashboard-shell">
        <aside className="dashboard-sidebar" aria-label="Chatbot admin navigation">
          <div className="workspace-brand">
            <span className="chatbot-symbol" aria-hidden="true"><Icon name="spark" size={15} /></span>
            <div>Devzard<span>AI workspace</span></div>
            <Icon name="chevron" size={12} />
          </div>
          <span className="sidebar-label">CHATBOT</span>
          <nav className="dashboard-nav" aria-label="Chatbot admin sections">
            {panels.map(item => (
              <button key={item.label} onClick={() => setPanel(item.label)} className={panel === item.label ? 'active' : ''} aria-pressed={panel === item.label}>
                <Icon name={item.icon} size={15} /><span>{item.label}</span>
                {item.label === 'Conversations' && <small>4</small>}
                {item.label === 'API keys' && <small className="chatbot-nav-ok">1</small>}
              </button>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <span><span className="status-dot" />Assistant online · 3 / 24 h limit</span>
            <div className="built-by"><span className="mono">DEVZARD AI</span></div>
          </div>
        </aside>

        <div className="dashboard-main">
          <div className="dashboard-topbar">
            <span>Chatbot <span className="breadcrumb-slash">/</span> <strong>{panel}</strong></span>
            <div className="dashboard-actions">
              <span className="chatbot-model-chip mono"><Icon name="spark" size={11} />custom · openai-compatible</span>
              <span className="dashboard-avatar">DZ</span>
            </div>
          </div>

          <div className="dashboard-content">
            <div className="dashboard-heading">
              <div>
                <h3>{panel}</h3>
                <p>{panel === 'Overview' ? 'How the assistant is performing across your site.' : panel === 'Conversations' ? 'Every visitor, every message, in one inbox.' : panel === 'Limits' ? 'Fair usage, enforced on the server.' : 'Connect one key — OpenAI or any compatible provider.'}</p>
              </div>
              <div className="dashboard-controls">
                {panel === 'Overview' && (
                  <>
                    <label className="sr-only" htmlFor={compact ? 'chatbot-range-home' : 'chatbot-range'}>Reporting period</label>
                    <select id={compact ? 'chatbot-range-home' : 'chatbot-range'} value={range} onChange={event => setRange(event.target.value)}>
                      <option value="7">Last 7 days</option>
                      <option value="30">Last 30 days</option>
                      <option value="90">Last 90 days</option>
                    </select>
                  </>
                )}
                <button className="mini-button" onClick={() => toast('Sample data — nothing was exported.')}><Icon name="download" size={12} /><span>Export</span></button>
              </div>
            </div>

            <div className="dashboard-panel" key={panel}>
              {(panel === 'Overview' || panel === 'Limits') && (
                <>
                  <div className="dashboard-metrics chatbot-metrics">
                    {[
                      { label: 'Messages answered', value: Math.round(8420 * multiplier).toLocaleString('en-US'), change: '+18.2%', icon: 'spark' as IconName },
                      { label: 'Conversations', value: Math.round(2130 * multiplier).toLocaleString('en-US'), change: '+11.4%', icon: 'mail' as IconName },
                      { label: 'Avg. per visitor', value: '2.4', change: '3 max', icon: 'users' as IconName },
                      { label: 'Limit hit', value: `${Math.round(14.6 * multiplier)}%`, change: 'of visitors', icon: 'clock' as IconName },
                    ].map(metric => (
                      <div className="dashboard-metric" key={metric.label}>
                        <div><span>{metric.label}</span><Icon name={metric.icon} size={13} /></div>
                        <strong>{metric.value}</strong>
                        <span className="metric-change"><Icon name="arrow-up" size={10} />{metric.change}<small>{panel === 'Limits' ? '3 / 24 h rule' : 'vs. previous period'}</small></span>
                      </div>
                    ))}
                  </div>
                  <div className="dashboard-charts">
                    <div className="revenue-panel">
                      <div className="panel-heading"><h4>{panel === 'Limits' ? 'Limit reached, by hour' : 'Message volume'}</h4><span><i className="status-dot" />Messages</span></div>
                      <Sparkline range={range} />
                    </div>
                    <div className="recent-panel">
                      <div className="panel-heading"><h4>Qualification funnel</h4></div>
                      <div className="chatbot-funnel">
                        {[{ label: 'Opened chat', value: 100 }, { label: 'Sent a message', value: 71 }, { label: 'Shared contact', value: 23 }, { label: 'Booked a call', value: 9 }].map(step => (
                          <div key={step.label}>
                            <p>{step.label}<span>{step.value}%</span></p>
                            <div><i style={{ width: `${step.value}%` }} /></div>
                          </div>
                        ))}
                      </div>
                      <p className="chatbot-funnel-note">The welcome message does the selling; the limit keeps replies readable for the team.</p>
                    </div>
                  </div>
                </>
              )}

              {panel === 'Limits' && (
                <div className="chatbot-limit-grid">
                  <div className="chatbot-limit-card">
                    <span className="mono">SERVER-ENFORCED</span>
                    <strong>3 <small>messages</small></strong>
                    <p>Per visitor, per rolling 24-hour window. Enforced by the API, not the browser, so clearing cookies does not reset it.</p>
                  </div>
                  <div className="chatbot-limit-card">
                    <span className="mono">EXEMPT</span>
                    <strong>Team <small>chats</small></strong>
                    <p>The widget is hidden inside /admin. Staff conversations are never counted and never appear in the inbox.</p>
                  </div>
                  <div className="chatbot-limit-card">
                    <span className="mono">WHEN THE LIMIT HITS</span>
                    <strong>Email <small>CTA</small></strong>
                    <p>The panel offers the contact email, the phone number and the project form — so a hot lead is never left at a dead end.</p>
                  </div>
                </div>
              )}

              {(panel === 'Conversations' || panel === 'Overview') && (
                <div className="chatbot-split">
                  <div className="orders-panel">
                    <div className="panel-heading"><h4>Recent conversations<span className="table-count">{SAMPLE_CONVERSATIONS.length}</span></h4><span className="mono">LIVE INBOX</span></div>
                    <div className="chatbot-convo-list">
                      {SAMPLE_CONVERSATIONS.map(item => (
                        <button key={item.id} type="button" className={`chatbot-convo${selected === item.id ? ' is-on' : ''}`} onClick={() => setSelected(item.id)}>
                          <span className="customer-avatar">{item.initials}</span>
                          <span className="chatbot-convo-main">
                            <strong>{item.name}<small className="mono">{item.id}</small></strong>
                            <span>{item.last}</span>
                          </span>
                          <span className="chatbot-convo-meta">
                            <small>{item.time}</small>
                            <em>{item.messages}/3</em>
                            <i className={`chatbot-status ${item.status === 'Limit reached' ? 'warn' : item.status === 'Qualified' ? 'good' : ''}`}>{item.status}</i>
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="chatbot-transcript">
                    <div className="panel-heading"><h4>{conversation.name}</h4><span className="mono">{conversation.id}</span></div>
                    <div className="chatbot-transcript-body">
                      {TRANSCRIPT.map((line, index) => (
                        <p key={index} className={`chatbot-line ${line.role}`}>{line.role === 'ai' ? <span className="chatbot-line-name">Devzard AI</span> : null}{line.text}</p>
                      ))}
                    </div>
                    <div className="chatbot-transcript-foot">
                      <span><Icon name="check" size={12} />Qualified lead · routed to email</span>
                      <button type="button" onClick={() => toast('Sample conversation — nothing was sent.')}>Follow up<Icon name="arrow" size={12} /></button>
                    </div>
                  </div>
                </div>
              )}

              {panel === 'API keys' && (
                <div className="chatbot-keys">
                  <div className="panel-heading"><h4>Connected provider</h4><span><i className="status-dot" />Key stored server-side</span></div>
                  <div className="chatbot-key-body">
                    <div className="chatbot-key-row"><span>API provider</span><strong>Custom · OpenAI-compatible</strong></div>
                    <div className="chatbot-key-row"><span>Base URL</span><code>https://api.openai.com/v1</code></div>
                    <div className="chatbot-key-row"><span>Model</span><code>gpt-4o-mini</code></div>
                    <div className="chatbot-key-row"><span>API key</span><code>sk-••••••••••••••••••••7f2c</code></div>
                    <div className="chatbot-key-row"><span>Status</span><strong className="text-cyan">Connected · tested 2 min ago</strong></div>
                  </div>
                  <div className="chatbot-key-note">
                    <Icon name="shield" size={14} />
                    <p>The key never reaches the browser. All provider calls are made by the server, and the admin screen only ever sees a masked value.</p>
                  </div>
                </div>
              )}
            </div>
            <div className="dashboard-feedback" role="status">{notice}</div>
          </div>

          <div className="dashboard-status">
            <span><Icon name="terminal" size={11} />CHATBOT ONLINE</span>
            <span><i className="status-dot" />PROVIDER CONNECTED</span>
            <span><Icon name="clock" size={11} />LIMIT 3 / 24 H</span>
            <span className="sample-data">SAMPLE DATA</span>
          </div>
        </div>
      </div>
    </div>
  );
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
          <div className="chatbot-product-mark" aria-hidden="true"><Icon name="spark" size={26} /></div>
          <div>
            <SectionLabel>DEVZARD / PRODUCT_003</SectionLabel>
            <h1>Devzard Chatbot<span className="chatbot-title-dot">.</span></h1>
            <p className="chatbot-lede">
              The assistant that turns a website visit into a project conversation. Drop one script tag into a site,
              connect any OpenAI-compatible key from this admin panel, and let it answer questions, qualify visitors and
              hand the good ones to your team — with every visitor limited to <strong>3 messages per 24 hours</strong>.
            </p>
            <div className="chatbot-pills">
              <span><i className="status-dot" />Live sample below</span>
              <span className="mono">OPENAI · OPENROUTER · GROQ · CUSTOM</span>
              <span className="mono">3 MESSAGES / 24 H</span>
            </div>
          </div>
        </div>
      </div>

      <div className="container chatbot-demo-wrap">
        <ChatbotDashboard />

        <div className="chatbot-under">
          <Reveal className="chatbot-feature">
            <Icon name="spark" size={20} />
            <h2>An assistant that sounds like the team.</h2>
            <p>Give it your services, your work and your tone. It answers in the visitor's language and answers with specifics — not a script.</p>
          </Reveal>
          <Reveal className="chatbot-feature" delay={80}>
            <Icon name="lock" size={20} />
            <h2>Any provider, one key.</h2>
            <p>OpenAI, OpenRouter, Groq, Together, or your own OpenAI-compatible gateway. Base URL and model are set inside the admin panel — no redeploy.</p>
          </Reveal>
          <Reveal className="chatbot-feature" delay={160}>
            <Icon name="clock" size={20} />
            <h2>Fair by design.</h2>
            <p>Three messages per visitor every 24 hours, enforced server-side. Enough to qualify a lead, never enough to replace a conversation.</p>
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
