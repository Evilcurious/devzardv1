import { useEffect, useMemo, useRef, useState } from 'react';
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
  { id: 'gemini', label: 'Google Gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-2.5-flash' },
  { id: 'ollama', label: 'Ollama Cloud', baseUrl: 'https://ollama.com/v1', model: '' },
  { id: 'custom', label: 'Custom · OpenAI-compatible', baseUrl: '', model: '' },
];

/** How long to wait after the last keystroke before asking the provider. */
const MODEL_LOOKUP_DELAY = 700;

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
  const [models, setModels] = useState<{ id: string; label: string }[]>([]);
  const [modelsState, setModelsState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [modelsNote, setModelsNote] = useState('');
  // The lookup runs from the admin screen, so a key already saved on the
  // server also populates the list — no retyping needed.
  const [hasStoredKey, setHasStoredKey] = useState(false);
  const lastLookup = useRef('');

  const load = async () => {
    try {
      const result = await api.chatAdmin() as { config: ChatConfig; conversations: ChatConversation[] };
      setConfig(result.config);
      setSaved(result.config);
      setHasStoredKey(Boolean(result.config.hasApiKey));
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
    const preset = PROVIDER_OPTIONS.find(item => item.id === id) || PROVIDER_OPTIONS[PROVIDER_OPTIONS.length - 1];
    setConfig({
      ...config,
      provider: preset.id as ChatConfig['provider'],
      baseUrl: preset.id === 'custom' ? config.baseUrl : preset.baseUrl,
      model: preset.model,
    });
    setModels([]);
    setModelsState('idle');
    setModelsNote('');
    lastLookup.current = '';
    setTestResult(null);
  };

  /**
   * Ask the provider which models this key can use.
   *
   * Runs when the operator finishes typing a key (or changes the base URL), and
   * never on every keystroke: the timer is cleared as they type and the same
   * key + URL pair is not requested twice. If the provider cannot list models,
   * the field stays editable and the note says why.
   */
  const keyReady = Boolean(config?.apiKey && config.apiKey.trim().length >= 8) || hasStoredKey;
  const canLookupModels = keyReady || (config?.provider === 'custom' && Boolean(config.baseUrl));
  useEffect(() => {
    if (!config || !canLookupModels || !config.baseUrl) return;
    const signature = `${config.provider}|${config.baseUrl}|${config.apiKey}`;
    if (signature === lastLookup.current) return;
    const timer = window.setTimeout(() => {
      lastLookup.current = signature;
      setModelsState('loading');
      setModelsNote('');
      api.chatModels(config)
        .then(result => {
          const reply = result as { ok: boolean; models: { id: string; label: string }[]; text: string };
          if (!reply.ok || !reply.models.length) {
            setModelsState('error');
            setModelsNote(reply.text || 'The provider did not list any models.');
            return;
          }
          setModels(reply.models);
          setModelsState('done');
          setModelsNote(`${reply.models.length} models from the provider.`);
          // Keep a blank model blank: compatible endpoints may choose their own default.
        })
        .catch(error => {
          setModelsState('error');
          setModelsNote(error instanceof Error ? error.message : 'Could not list the models.');
        });
    }, MODEL_LOOKUP_DELAY);
    return () => window.clearTimeout(timer);
  }, [config?.apiKey, config?.baseUrl, canLookupModels]); // eslint-disable-line react-hooks/exhaustive-deps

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
        <p className="admin-note">Connect a built-in provider or an OpenAI-compatible endpoint. Model discovery queries the selected provider only. API credentials stay on the server. Visitors get {config.messageLimit} messages per {config.windowHours} hours.</p>

        <section className="admin-panel">
          <h2>Provider</h2>
          <div className="admin-form-grid">
            <Field label="API provider" hint="Choose a provider, or enter your own OpenAI-compatible endpoint">
              <Select value={config.provider} onChange={event => applyPreset(event.target.value)}>
                {PROVIDER_OPTIONS.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
              </Select>
            </Field>
            <div className="admin-field admin-model-field">
              <span>
                Model
                <small>
                  {modelsState === 'loading' ? 'Asking the provider for its models…'
                    : modelsState === 'done' ? modelsNote
                    : modelsState === 'error' ? 'List unavailable — type the model id'
                    : config.provider === 'custom' || config.provider === 'ollama' ? 'Model is optional; compatible endpoints may use their own default' : 'Only models returned by this provider appear below'}
                </small>
              </span>
              <div className="admin-model-input">
                {models.length > 0 ? (
                  <Select
                    value={models.some(item => item.id === config.model) ? config.model : ''}
                    onChange={event => setConfig({ ...config, model: event.target.value })}
                  >
                    <option value="">{config.model ? `Current: ${config.model}` : 'Use provider default (leave blank)'}</option>
                    {models.map(item => (
                      <option key={item.id} value={item.id}>
                        {item.label === item.id ? item.id : `${item.label} — ${item.id}`}
                      </option>
                    ))}
                  </Select>
                ) : (
                  <TextInput
                    value={config.model}
                    placeholder={config.provider === 'custom' ? 'Optional — provider default' : 'gpt-4o-mini'}
                    autoComplete="off"
                    spellCheck={false}
                    onChange={event => setConfig({ ...config, model: event.target.value })}
                  />
                )}
                {modelsState === 'loading' && <span className="admin-model-spin" aria-hidden="true" />}
                {canLookupModels && config.baseUrl && (
                  <button
                    type="button"
                    className="admin-btn ghost small"
                    aria-label="Refresh the model list"
                    title="Refresh the model list"
                    onClick={() => {
                      lastLookup.current = '';
                      setModelsState('idle');
                      setModelsNote('');
                      setConfig(current => (current ? { ...current } : current));
                    }}
                  >
                    <Icon name="bolt" size={13} />
                  </button>
                )}
              </div>
              {models.length === 0 && (
                <em className="admin-model-hint">
                  The exact id the provider expects, e.g. <code>openai/gpt-4o-mini</code> — not the model's display name.
                </em>
              )}
              {modelsState === 'error' && modelsNote && <em className="admin-model-error">{modelsNote}</em>}
            </div>
          </div>
          <Field label="Base URL" hint={config.provider === 'custom' ? 'OpenAI-compatible API root. Use a reachable HTTPS URL; localhost is not reachable from the deployed server.' : 'Provider endpoint. Use a reachable public URL.'}>
            <TextInput value={config.baseUrl} placeholder="https://api.openai.com/v1" onChange={event => setConfig({ ...config, baseUrl: event.target.value })} />
          </Field>
          <div className="admin-key-row">
            <Field label="API key" hint={config.hasApiKey ? 'A key is saved. Paste a new one to replace it.' : config.provider === 'custom' ? 'Optional only if your endpoint allows unauthenticated requests. Stored server-side.' : 'Required by this provider. Stored server-side and never returned in full.'}>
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
