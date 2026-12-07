import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../cms/client';
import type { ChatMessage, ChatProfile } from '../cms/types';
import { Icon } from './ui';

/**
 * Devzard AI — the floating assistant.
 *
 * The conversation lives in Postgres, keyed by an httpOnly visitor cookie, so
 * the 3-messages-per-24-hours limit cannot be reset by clearing a local
 * counter — and the transcript comes back after a reload or a return visit.
 * The widget only ever shows the public profile: it never receives the API
 * key, the model or the provider.
 */

const STORAGE_KEY = 'dz_chat_conversation';

type History = {
  conversationId: string;
  messages: ChatMessage[];
  remaining: number | null;
  resetAt: string | null;
  updatedAt: string | null;
};

type Phase = 'closed' | 'open';

function timeAgo(iso: string) {
  const minutes = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h`;
  return `${Math.round(hours / 24)} d`;
}

export function ChatWidget() {
  const [profile, setProfile] = useState<ChatProfile | null>(null);
  const [phase, setPhase] = useState<Phase>('closed');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [conversationId, setConversationId] = useState('');
  const [remaining, setRemaining] = useState<number | null>(null);
  const [resetAt, setResetAt] = useState<string | null>(null);
  const [limitHit, setLimitHit] = useState(false);
  const [nudge, setNudge] = useState(false);
  const [restored, setRestored] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const open = useCallback(() => {
    document.querySelectorAll('dialog[open]').forEach(dialog => (dialog as HTMLDialogElement).close());
    setPhase('open');
  }, []);
  const scroller = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    let active = true;
    api.chatPublic()
      .then(profileResult => { if (active) setProfile(profileResult as ChatProfile); })
      .catch(() => { if (active) setProfile(null); });
    try {
      const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null') as { id?: string } | null;
      if (saved?.id) setConversationId(saved.id);
    } catch { /* ignore an unreadable cache */ }
    return () => { active = false; };
  }, []);

  const persist = useCallback((id: string) => {
    setConversationId(id);
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ id })); } catch { /* storage may be blocked */ }
  }, []);

  const applyHistory = useCallback((history: History) => {
    const seen = history.messages.filter(item => item.role !== 'system');
    setMessages(seen);
    setRestored(seen.length > 0);
    setRemaining(history.remaining);
    setResetAt(history.resetAt);
    setLimitHit(history.remaining === 0);
    if (history.conversationId) persist(history.conversationId);
  }, [persist]);

  const refreshHistory = useCallback(async () => {
    setRestoring(true);
    try { applyHistory(await api.chatHistory() as History); }
    catch { /* keep whatever is on screen */ }
    finally { setRestoring(false); }
  }, [applyHistory]);

  // The transcript lives server-side: pull it on mount (reload) and again the
  // first time the panel opens (a returning visitor, possibly another tab).
  const booted = useRef(false);
  useEffect(() => {
    if (booted.current || !profile) return;
    booted.current = true;
    void refreshHistory();
  }, [profile, refreshHistory]);

  const opened = useRef(false);
  useEffect(() => {
    if (phase !== 'open') return;
    if (!opened.current) { opened.current = true; return; }
    void refreshHistory();
  }, [phase, refreshHistory]);

  // Re-sync when the visitor comes back to the tab (left the site and returned).
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === 'visible' && phase === 'open') void refreshHistory(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [phase, refreshHistory]);

  // A gentle invitation, once per visit, never over a modal.
  useEffect(() => {
    if (!profile?.enabled || phase === 'open') return;
    const timer = window.setTimeout(() => setNudge(true), 9000);
    return () => window.clearTimeout(timer);
  }, [phase, profile?.enabled]);

  useEffect(() => {
    if (phase !== 'open') return;
    setNudge(false);
    const timer = window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 240);
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setPhase('closed'); };
    window.addEventListener('keydown', onKey);
    return () => { window.clearTimeout(timer); window.removeEventListener('keydown', onKey); };
  }, [phase]);

  useEffect(() => {
    const node = scroller.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages, busy, phase]);

  const send = async (raw: string, quick = false) => {
    const message = raw.trim();
    if (!message || busy || limitHit) return;
    setBusy(true);
    setError('');
    setMessages(current => [...current, { role: 'user', content: message, time: new Date().toISOString() }]);
    setInput('');
    try {
      const result = await api.chatSend(conversationId, message) as {
        conversationId: string;
        messages: ChatMessage[];
        remaining: number | null;
        resetAt: string | null;
      };
      if (result.conversationId) persist(result.conversationId);
      setMessages(result.messages.filter(item => item.role !== 'system'));
      setRemaining(result.remaining);
      setResetAt(result.resetAt);
      if (result.remaining === 0) setLimitHit(true);
      if (quick) inputRef.current?.focus({ preventScroll: true });
    } catch (caught) {
      const typed = caught as Error & { limitReached?: boolean; resetAt?: string; setupRequired?: boolean };
      const text = typed.message || 'The assistant could not answer just now.';
      if (typed.limitReached) {
        setLimitHit(true);
        if (typed.resetAt) setResetAt(typed.resetAt);
        setRemaining(0);
      }
      if (typed.setupRequired) setNeedsSetup(true);
      setError(text);
      setMessages(current => current.length && current[current.length - 1].role === 'user' ? current.slice(0, -1) : current);
    } finally {
      setBusy(false);
    }
  };

  if (!profile?.enabled) return null;

  const remainingCount = remaining ?? profile.messageLimit;
  const limitReached = limitHit || remainingCount <= 0;

  const composerDisabled = busy || limitReached || !profile.configured;

  return (
    <div className={`dz-chat${phase === 'open' ? ' is-open' : ''}`}>
      {nudge && phase === 'closed' && (
        <button type="button" className="dz-chat-nudge" onClick={open}>
          <span className="dz-chat-nudge-dot" aria-hidden="true" />
          <span><strong>{profile.name}</strong> is here — ask about your project.</span>
          <Icon name="close" size={12} />
        </button>
      )}

      <button
        type="button"
        className="dz-chat-fab"
        aria-label={phase === 'open' ? 'Close the Devzard chat' : `Chat with ${profile.name}`}
        aria-expanded={phase === 'open'}
        onClick={() => (phase === 'open' ? setPhase('closed') : open())}
      >
        {phase === 'open' ? <Icon name="close" size={20} /> : <><span className="dz-chat-fab-glow" aria-hidden="true" /><Icon name="spark" size={20} /><span className="dz-chat-fab-label">Ask {profile.name}</span></>}
      </button>

      {phase === 'open' && (
        <section className="dz-chat-panel" aria-label={`${profile.name} chat`}>
          <header className="dz-chat-head">
            <span className="dz-chat-avatar" aria-hidden="true"><Icon name="spark" size={16} /></span>
            <div>
              <strong>{profile.name}</strong>
              <span><i className="status-dot" />{profile.description}</span>
            </div>
            <button type="button" className="dz-chat-close" onClick={() => setPhase('closed')} aria-label="Close chat"><Icon name="close" size={16} /></button>
          </header>

          <div className="dz-chat-log" ref={scroller} aria-live="polite">
            <div className="dz-chat-msg assistant dz-chat-welcome">
              <span className="dz-chat-bubble">
                <span className="dz-chat-greeting">WELCOME / {profile.name.toUpperCase()}</span>
                {profile.welcome.split('\n').filter(Boolean).map((line, index) => <span key={index}>{line}</span>)}
              </span>
            </div>
            {(!profile.configured || needsSetup) && (
              <div className="dz-chat-setup" role="status">
                <Icon name="lock" size={15} />
                <div>
                  <strong>The assistant is not connected yet.</strong>
                  <p>Add an OpenAI-compatible key in <a href="/admin/chatbot">Admin → Devzard AI</a> to switch it on. Until then: <a href={`mailto:${profile.contactEmail}`}>{profile.contactEmail}</a>.</p>
                </div>
              </div>
            )}
            {restoring && messages.length === 0 && (
              <div className="dz-chat-restoring" role="status"><i /><span>Restoring your conversation…</span></div>
            )}
            {profile.configured && profile.quickReplies.length > 0 && messages.length === 0 && !restoring && (
              <div className="dz-chat-quick">
                {profile.quickReplies.map(reply => (
                  <button key={reply} type="button" disabled={composerDisabled} onClick={() => send(reply, true)}>{reply}</button>
                ))}
              </div>
            )}
            {messages.map((message, index) => (
              <div className={`dz-chat-msg ${message.role}`} key={`${message.time}-${index}`}>
                <span className="dz-chat-bubble">{message.content}</span>
              </div>
            ))}
            {busy && <div className="dz-chat-msg assistant"><span className="dz-chat-bubble dz-chat-typing"><i /><i /><i /></span></div>}
            {limitReached && (
              <div className="dz-chat-limit" role="status">
                <Icon name="lock" size={15} />
                <div>
                  <strong>That's {profile.messageLimit} messages for now.</strong>
                  <p>Every visitor gets {profile.messageLimit} messages per {profile.windowHours} hours so the team can answer everyone properly{resetAt ? `, or in about ${timeAgo(resetAt)}` : ''}.</p>
                  <p className="dz-chat-limit-cta">
                    Want a real answer today? <a href={`mailto:${profile.contactEmail}?subject=${encodeURIComponent('Project inquiry from the Devzard chat')}`}>Email {profile.contactEmail}</a> or <a href="/#contact">start a project</a>.
                  </p>
                </div>
              </div>
            )}
            {error && !limitReached && <p className="dz-chat-error" role="alert">{error}</p>}
          </div>

          <form
            className="dz-chat-composer"
            onSubmit={event => { event.preventDefault(); void send(input); }}
          >
            <textarea
              ref={inputRef}
              value={input}
              onChange={event => setInput(event.target.value.slice(0, 1200))}
              onKeyDown={event => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  void send(input);
                }
              }}
              rows={1}
              placeholder={!profile.configured ? 'Waiting for the API key' : limitReached ? 'Message limit reached' : 'What are you building?'}
              aria-label="Message the assistant"
              disabled={composerDisabled}
            />
            <button type="submit" disabled={composerDisabled || !input.trim()} aria-label="Send message"><Icon name="arrow" size={17} /></button>
            <span className="dz-chat-count mono">
              {limitReached ? 'LIMIT' : `${Math.max(0, remainingCount)}/${profile.messageLimit}`}
            </span>
          </form>
          <footer className="dz-chat-foot">
            <i className="status-dot" /> Powered by Devzard AI
            <span>{restored ? 'History saved' : `${profile.messageLimit} messages / ${profile.windowHours}h`}</span>
          </footer>
        </section>
      )}
    </div>
  );
}
