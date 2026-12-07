import { useEffect, useMemo, useState } from 'react';
import { api, type AiConfigInput, type AiConfigView } from '../../cms/client';
import { AI_PROVIDERS, providerPreset, type AiProviderId } from '../../ai/providers';
import { Icon } from '../../components/ui';
import { Field, Guard, SaveBar, Select, TextInput, Toast } from '../ui';

type Draft = AiConfigInput;

const emptyDraft: Draft = { provider: 'custom', baseUrl: '', model: '' };

function sameEndpoint(config: { provider: AiProviderId; baseUrl: string }, saved: AiConfigView | null) {
  return Boolean(saved && config.provider === saved.provider && config.baseUrl.trim().replace(/\/+$/, '') === saved.baseUrl.replace(/\/+$/, ''));
}

export default function AIProvidersPage() {
  const [saved, setSaved] = useState<AiConfigView | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState('');
  const [testError, setTestError] = useState('');
  const [message, setMessage] = useState('');
  const [toast, setToast] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const config = await api.aiConfig() as AiConfigView;
        if (!active) return;
        setSaved(config);
        setDraft({ provider: config.provider, baseUrl: config.baseUrl, model: config.model });
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : 'Could not load AI provider settings.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const preset = providerPreset(draft.provider);
  const canKeepSavedKey = sameEndpoint(draft, saved) && Boolean(saved?.hasApiKey) && draft.apiKey === undefined;
  const hasApiKey = draft.apiKey !== undefined ? Boolean(draft.apiKey) : canKeepSavedKey;
  const dirty = Boolean(saved && (
    draft.provider !== saved.provider
    || draft.baseUrl !== saved.baseUrl
    || draft.model !== saved.model
    || draft.apiKey !== undefined
  ));
  const payload = useMemo<AiConfigInput>(() => ({
    provider: draft.provider,
    baseUrl: draft.baseUrl.trim(),
    model: draft.model.trim(),
    ...(draft.apiKey !== undefined ? { apiKey: draft.apiKey.trim() } : {}),
  }), [draft.provider, draft.baseUrl, draft.model, draft.apiKey]);

  const selectProvider = (provider: AiProviderId) => {
    const next = providerPreset(provider);
    setDraft({ provider, baseUrl: next.baseUrl, model: '' });
    setError('');
    setTestError('');
    setMessage('');
  };

  const save = async () => {
    setSaving(true); setError(''); setTestError(''); setMessage('');
    try {
      const config = await api.saveAiConfig(payload) as AiConfigView;
      setSaved(config);
      setDraft({ provider: config.provider, baseUrl: config.baseUrl, model: config.model });
      setToast('AI provider saved.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save AI provider settings.');
    } finally { setSaving(false); }
  };

  const test = async () => {
    setTesting(true); setTestError(''); setMessage('');
    try {
      const result = await api.testAiConfig(payload) as { message: string };
      setMessage(result.message);
    } catch (caught) {
      setTestError(caught instanceof Error ? caught.message : 'The provider connection test failed.');
    } finally { setTesting(false); }
  };

  if (loading) return <div className="page-loading" role="status"><span className="loading-line" />Loading AI providers...</div>;

  return (
    <Guard dirty={dirty}>
      <div className="admin-page">
        <header className="admin-page-head"><div><p className="admin-kicker">Integrations</p><h1>AI Providers</h1></div></header>
        <p className="admin-note">Configure an OpenAI-compatible provider for server-side AI features. The model is optional: leave it empty to let the provider choose its default.</p>
        {!saved && error && <p className="admin-provider-status error" role="alert"><Icon name="close" size={15} />{error}</p>}

        <section className="admin-panel">
          <h2>Provider</h2>
          <Field label="Provider" hint="Choose a preset or a custom endpoint"><Select value={draft.provider} onChange={event => selectProvider(event.target.value as AiProviderId)}>{AI_PROVIDERS.map(provider => <option key={provider.id} value={provider.id}>{provider.name}</option>)}</Select></Field>
          <p className="admin-note">{preset.description}</p>
          <Field label="API base URL" hint="Example: https://api.example.com/v1"><TextInput type="url" value={draft.baseUrl} onChange={event => { setDraft({ ...draft, baseUrl: event.target.value }); setTestError(''); setMessage(''); }} placeholder="https://api.example.com/v1" spellCheck={false} autoComplete="off" /></Field>
          <Field label="Model" hint="Optional — blank uses the provider default"><TextInput value={draft.model} onChange={event => { setDraft({ ...draft, model: event.target.value }); setTestError(''); setMessage(''); }} placeholder="Leave empty for provider default" spellCheck={false} autoComplete="off" /></Field>
          <Field label="API key" hint={hasApiKey ? 'A key is configured. Leave blank to keep it.' : 'Only required if your endpoint uses authentication.'}>
            <TextInput type="password" value={draft.apiKey || ''} onChange={event => { setDraft({ ...draft, apiKey: event.target.value }); setTestError(''); setMessage(''); }} placeholder={canKeepSavedKey ? 'Saved key — leave blank to keep' : 'Paste API key'} autoComplete="new-password" spellCheck={false} />
          </Field>
          <div className="admin-provider-actions">
            {hasApiKey && <button type="button" className="admin-btn ghost small" onClick={() => setDraft({ ...draft, apiKey: '' })}><Icon name="trash" size={14} />{draft.apiKey === undefined ? 'Remove saved key' : 'Clear key'}</button>}
            {preset.keysUrl && <a className="admin-btn ghost small" href={preset.keysUrl} target="_blank" rel="noopener noreferrer">Get an API key<Icon name="external" size={14} /></a>}
          </div>
          {saved && !sameEndpoint(draft, saved) && !draft.apiKey && saved.hasApiKey && <p className="admin-note">The endpoint changed, so the saved key will not be copied to the new provider. Enter a new key if required.</p>}
        </section>

        <section className="admin-panel">
          <h2>Connection test</h2>
          <p className="admin-note">The server calls the provider’s <code>/models</code> endpoint. It does not generate tokens or incur inference usage. Custom endpoints must be public and expose the OpenAI-compatible models route.</p>
          <button type="button" className="admin-btn ghost" onClick={test} disabled={testing || !draft.baseUrl.trim()}>{testing ? 'Testing connection…' : 'Test connection'}</button>
          {message && <p className="admin-provider-status success" role="status"><Icon name="check" size={15} />{message}</p>}
          {testError && <p className="admin-provider-status error" role="alert"><Icon name="close" size={15} />{testError}</p>}
        </section>

        <section className="admin-panel admin-provider-security">
          <Icon name="shield" size={19} />
          <div><h2>Server-side secret</h2><p className="admin-note">The API key is stored separately from website content, is never returned to the browser, and is never included in public content or content exports. Only authenticated admin requests can update or test it.</p></div>
        </section>

        <SaveBar dirty={dirty} saving={saving} onSave={save} error={saved ? error : ''} />
        {toast && <Toast message={toast} onDone={() => setToast('')} />}
      </div>
    </Guard>
  );
}
