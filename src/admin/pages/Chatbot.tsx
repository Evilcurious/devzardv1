import { useEffect, useMemo, useState } from 'react';
import { api } from '../../cms/client';
import type { ChatConfig, ChatConversation } from '../../cms/types';
import { Icon } from '../../components/ui';
import { Badge, Confirm, Field, Guard, Select, TextArea, TextInput, Toast, Toggle } from '../ui';

interface Preset { id: string; label: string; baseUrl: string; model: string }

const PROVIDER_OPTIONS: Preset[] = [
  { id: 'openai', label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  { id: 'openrouter', label: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', model: 'openai/gpt-4o-mini' },
  { id: 'groq', label: 'Groq', baseUrl: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile' },
  { id: 'together', label: 'Together AI', baseUrl: 'https://api.together.xyz/v1', model: 'meta-llama/Llama-3.3-70B-Instruct-Turbo' },
  { id: 'custom', label: 'Custom · OpenAI-compatible', baseUrl: '', model: '' },
];

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.round(hours / 24)} d ago`;
}

export default function ChatbotAdminPage() {
  const [config, setConfig] = useState<ChatConfig | null>(null);
  const [saved, setSaved] = useState<ChatConfig | null>(null);
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [selected, setSelected] = useState<string>('');
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [toast, setToast] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const [revealKey, setRevealKey] = useState(false);

  const load = async () => {
    try {
      const result = await api.chatAdmin() as { config: ChatConfig; conversations: ChatConversation[] };
      setConfig(result.config);
      setSaved(result.config);
      setConversations(result.conversations || []);
      setSelected(current => current || result.conversations?.[0]?.id || '');
      setLoadError('');
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not load the chatbot settings.');
    }
  };

  useEffect(() => { void load(); }, []);

  const dirty = Boolean(config && saved && JSON.stringify(config) !== JSON.stringify(saved));
  const conversation = useMemo(() => conversations.find(item => item.id === selected) ?? conversations[0], [conversations, selected]);
  const quickReplies = config?.quickReplies.join('\n') ?? '';

  const save = async () => {
    if (!config) return;
    setSaving(true);
    try {
      const result = await api.chatSave(config) as { config: ChatConfig };
      setConfig(result.config);
      setSaved(result.config);
      setToast('Devzard AI settings saved.');
      await load();
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Could not save the chatbot settings.');
    }
    setSaving(false);
  };

  const test = async () => {
    if (!config) return;
    setTesting(true);
    setTestResult(null);
    try {
      const result = await api.chatTest(config) as { ok: boolean; text: string };
      setTestResult(result);
    } catch (error) {
      setTestResult({ ok: false, text: error instanceof Error ? error.message : 'The connection test failed.' });
    }
    setTesting(false);
  };

  const applyPreset = (id: string) => {
    if (!config) return;
    const preset = PROVIDER_OPTIONS.find(item => item.id === id) || PROVIDER_OPTIONS[4];
    setConfig({
      ...config,
      provider: preset.id as ChatConfig['provider'],
      baseUrl: preset.id === 'custom' ? config.baseUrl || 'https://api.openai.com/v1' : preset.baseUrl,
      model: preset.id === 'custom' ? config.model : preset.model,
    });
    setTestResult(null);
  };

  if (loadError) {
    return (
      <div className="admin-page">
        <header className="admin-page-head"><div><p className="admin-kicker">Assistant</p><h1>Devzard AI</h1></div></header>
        <p className="admin-form-error">{loadError}</p>
        <button type="button" className="admin-btn ghost" onClick={() => { setLoadError(''); void load(); }}>Try again</button>
      </div>
    );
  }

  if (!config) return <div className="admin-boot" role="status">Loading Devzard AI…</div>;

  return (
    <Guard dirty={dirty}>
      <div className="admin-page admin-chatbot">
        <header className="admin-page-head">
          <div>
            <p className="admin-kicker">Assistant</p>
            <h1>Devzard AI</h1>
          </div>
          <div className="admin-chatbot-head-actions">
            <Badge tone={config.hasApiKey ? 'live' : 'warn'}>{config.hasApiKey ? 'Key connected' : 'No API key'}</Badge>
            <Badge tone={config.enabled ? 'live' : 'muted'}>{config.enabled ? 'Live on site' : 'Hidden'}</Badge>
          </div>
        </header>
        <p className="admin-note">Chatbot integration for your website. The API key is stored on the server and never sent to the browser. Visitors get {config.messageLimit} messages per {config.windowHours} hours, enforced in the API.</p>

        <section className="admin-panel">
          <h2>Provider</h2>
          <div className="admin-form-grid">
            <Field label="API provider" hint="OpenAI or any OpenAI-compatible endpoint">
              <Select value={config.provider} onChange={event => applyPreset(event.target.value)}>
                {PROVIDER_OPTIONS.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
              </Select>
            </Field>
            <Field label="Model" hint="e.g. gpt-4o-mini, openai/gpt-4o-mini">
              <TextInput value={config.model} placeholder="gpt-4o-mini" onChange={event => setConfig({ ...config, model: event.target.value })} />
            </Field>
          </div>
          <Field label="Base URL" hint="Anything that speaks POST /chat/completions">
            <TextInput value={config.baseUrl} placeholder="https://api.openai.com/v1" onChange={event => setConfig({ ...config, baseUrl: event.target.value })} />
          </Field>
          <div className="admin-key-row">
            <Field label="API key" hint={config.hasApiKey ? 'A key is saved. Paste a new one to replace it.' : 'Stored server-side, masked everywhere else'}>
              <div className="admin-key-input">
                <TextInput
                  type={revealKey ? 'text' : 'password'}
                  value={config.apiKey}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="sk-…"
                  onChange={event => setConfig({ ...config, apiKey: event.target.value })}
                />
                <button type="button" className="admin-btn ghost small" onClick={() => setRevealKey(value => !value)} aria-label={revealKey ? 'Hide the key field' : 'Show the key field'}>
                  <Icon name="eye" size={14} />{revealKey ? 'Hide' : 'Show'}
                </button>
              </div>
            </Field>
          </div>
          <div className="admin-form-grid">
            <Field label="Temperature" hint="0 precise · 2 creative">
              <TextInput type="number" min={0} max={2} step={0.1} value={config.temperature} onChange={event => setConfig({ ...config, temperature: Number(event.target.value) })} />
            </Field>
            <Field label="Max reply tokens">
              <TextInput type="number" min={64} max={4000} step={32} value={config.maxTokens} onChange={event => setConfig({ ...config, maxTokens: Number(event.target.value) })} />
            </Field>
          </div>
          <div className="admin-quick admin-chatbot-test">
            <button type="button" className="admin-btn ghost" disabled={testing || !config.baseUrl || !config.model} onClick={() => void test()}>
              <Icon name="bolt" size={14} />{testing ? 'Testing…' : 'Test connection'}
            </button>
            {testResult && <p className={`admin-test-result ${testResult.ok ? 'ok' : 'bad'}`} role="status"><Icon name={testResult.ok ? 'check' : 'close'} size={13} />{testResult.text}</p>}
          </div>
        </section>

        <section className="admin-panel">
          <h2>Usage limits</h2>
          <div className="admin-form-grid">
            <Field label="Messages per visitor" hint="0 disables the limit">
              <TextInput type="number" min={0} max={100} value={config.messageLimit} onChange={event => setConfig({ ...config, messageLimit: Number(event.target.value) })} />
            </Field>
            <Field label="Window (hours)" hint="Rolling window, checked on every message">
              <TextInput type="number" min={1} max={720} value={config.windowHours} onChange={event => setConfig({ ...config, windowHours: Number(event.target.value) })} />
            </Field>
          </div>
          <p className="admin-note">Current rule: each visitor can send <strong>{config.messageLimit}</strong> messages every <strong>{config.windowHours}</strong> hours. The limit lives in the server — clearing browser storage does not reset it.</p>
        </section>

        <section className="admin-panel">
          <h2>Widget on the site</h2>
          <div className="admin-inline">
            <Toggle checked={config.enabled} onChange={enabled => setConfig({ ...config, enabled })} label="Show the chat button" />
          </div>
          <div className="admin-form-grid">
            <Field label="Assistant name">
              <TextInput maxLength={60} value={config.name} onChange={event => setConfig({ ...config, name: event.target.value })} />
            </Field>
            <Field label="Tagline">
              <TextInput maxLength={280} value={config.description} onChange={event => setConfig({ ...config, description: event.target.value })} />
            </Field>
          </div>
          <Field label="Welcome message" hint="First message in the panel — line breaks are kept">
            <TextArea rows={6} value={config.welcome} onChange={event => setConfig({ ...config, welcome: event.target.value })} />
          </Field>
          <Field label="Quick replies" hint="One per line, max 4">
            <TextArea rows={3} value={quickReplies} onChange={event => setConfig({ ...config, quickReplies: event.target.value.split('\n').map(line => line.trim()).filter(Boolean).slice(0, 4) })} />
          </Field>
          <div className="admin-form-grid">
            <Field label="Fallback email">
              <TextInput type="email" value={config.contactEmail} onChange={event => setConfig({ ...config, contactEmail: event.target.value })} />
            </Field>
            <Field label="Fallback phone">
              <TextInput value={config.contactPhone} onChange={event => setConfig({ ...config, contactPhone: event.target.value })} />
            </Field>
          </div>
        </section>

        <section className="admin-panel">
          <h2>Prompt</h2>
          <Field label="System prompt" hint="The assistant's role, tone and rules">
            <TextArea rows={10} value={config.systemPrompt} onChange={event => setConfig({ ...config, systemPrompt: event.target.value })} />
          </Field>
          <p className="admin-note">Services, published work and products from the CMS are added to this prompt automatically on every request.</p>
        </section>

        <section className="admin-panel">
          <h2>Knowledge notes</h2>
          {config.knowledge.map((item, index) => (
            <div className="admin-stack admin-knowledge-row" key={index}>
              <div className="admin-form-grid">
                <Field label="Title"><TextInput value={item.title} onChange={event => setConfig({ ...config, knowledge: config.knowledge.map((entry, position) => position === index ? { ...entry, title: event.target.value } : entry) })} /></Field>
                <Field label="Note"><TextArea rows={2} value={item.content} onChange={event => setConfig({ ...config, knowledge: config.knowledge.map((entry, position) => position === index ? { ...entry, content: event.target.value } : entry) })} /></Field>
              </div>
              <button type="button" className="admin-btn ghost small" onClick={() => setConfig({ ...config, knowledge: config.knowledge.filter((_, position) => position !== index) })}><Icon name="trash" size={13} />Remove</button>
            </div>
          ))}
          <button type="button" className="admin-btn ghost small" onClick={() => setConfig({ ...config, knowledge: [...config.knowledge, { title: '', content: '' }] })}><Icon name="plus" size={13} />Add note</button>
        </section>

        <div className={`admin-savebar ${dirty ? '' : 'is-clean'}`}>
          <span>{dirty ? 'Unsaved changes' : 'All changes saved'}</span>
          <div className="admin-quick">
            {dirty && <button type="button" className="admin-btn ghost" onClick={() => { if (saved) setConfig(saved); }}>Discard</button>}
            <button type="button" className="admin-btn primary" disabled={saving || !dirty} onClick={() => void save()}>{saving ? 'Saving…' : 'Save settings'}</button>
          </div>
        </div>

        <section className="admin-panel">
          <h2>Conversations <span className="admin-count">{conversations.length}</span></h2>
          {conversations.length === 0 ? (
            <p className="admin-note">No conversations yet. When a visitor messages <strong>{config.name}</strong> on the site, the transcript appears here.</p>
          ) : (
            <div className="admin-chat-inbox">
              <ul className="admin-chat-list">
                {conversations.map(item => (
                  <li key={item.id}>
                    <button type="button" className={conversation?.id === item.id ? 'on' : ''} onClick={() => setSelected(item.id)}>
                      <strong>{item.visitor.userAgent ? item.visitor.userAgent.slice(0, 48) : 'Website visitor'}</strong>
                      <span>{item.title}</span>
                      <small>{timeAgo(item.updatedAt)} · {item.messages.filter(message => message.role === 'user').length} sent</small>
                    </button>
                    <button type="button" className="admin-chat-delete" aria-label="Delete conversation" onClick={() => setPending(item.id)}><Icon name="trash" size={13} /></button>
                  </li>
                ))}
              </ul>
              {conversation && (
                <div className="admin-chat-transcript">
                  <div className="admin-chat-transcript-head">
                    <strong>{conversation.title}</strong>
                    <span>{timeAgo(conversation.updatedAt)}</span>
                  </div>
                  <div className="admin-chat-transcript-body">
                    {conversation.messages.filter(message => message.role !== 'system').map((message, index) => (
                      <p key={`${message.time}-${index}`} className={message.role}>{message.role === 'assistant' ? <span>Devzard AI</span> : null}{message.content}</p>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {pending && <Confirm title="Delete this conversation?" text="The transcript will be removed from the server. This cannot be undone." confirmLabel="Delete" onClose={() => setPending(null)} onConfirm={async () => { await api.chatDelete(pending); setPending(null); setToast('Conversation deleted.'); await load(); }} />}
        {toast && <Toast message={toast} onDone={() => setToast('')} />}
      </div>
    </Guard>
  );
}
