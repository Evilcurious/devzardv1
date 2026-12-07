import { useCallback, useEffect, useRef, useState } from 'react';
import { useChat } from '../lib/useChat';
import { Icon } from './ui';

/**
 * Devzard AI — the floating assistant.
 *
 * The conversation lives in Postgres, keyed by an httpOnly visitor cookie, so
 * the message allowance cannot be reset by clearing a local counter — and the
 * transcript comes back after a reload or a return visit. It shares the
 * useChat engine with the inline panel, so both surfaces always show the same
 * conversation.
 *
 * The widget is a button until the visitor asks for it: it opens on a click of
 * the floating action button (or a "chat=1" deep link) and never on page load,
 * so it cannot cover the page's own content when a page already has a chat on
 * it. It closes on Escape, the close control, or a click outside the panel.
 */

type Phase = 'closed' | 'open';

export function ChatWidget({ openSignal = 0 }: { openSignal?: number }) {
  const [phase, setPhase] = useState<Phase>('closed');
  const [nudge, setNudge] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const panelRef = useRef<HTMLElement>(null);

  const open = useCallback(() => {
    document.querySelectorAll('dialog[open]').forEach(dialog => (dialog as HTMLDialogElement).close());
    setPhase('open');
  }, []);

  // The homepage band's "open the chat" link bumps the signal; it must open,
  // not close, even if the visitor already has the panel open.
  useEffect(() => { if (openSignal > 0) open(); }, [openSignal, open]);

  const chat = useChat(open);
  const { profile, messages, input, setInput, busy, error, limitHit, restored, restoring, needsSetup, send } = chat;

  // A gentle invitation, once per visit, never over a modal.
  useEffect(() => {
    if (!profile?.enabled || phase === 'open') return;
    const timer = window.setTimeout(() => setNudge(true), 9000);
    return () => window.clearTimeout(timer);
  }, [phase, profile?.enabled]);

  useEffect(() => {
    if (phase !== 'open') return;
    setNudge(false);
    // Only take focus if the visitor has not already moved on to something else
    // (a tap elsewhere closes the panel; this also covers a fast tab-out).
    const timer = window.setTimeout(() => {
      if (panelRef.current && !panelRef.current.contains(document.activeElement)) inputRef.current?.focus({ preventScroll: true });
    }, 240);
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setPhase('closed'); };
    window.addEventListener('keydown', onKey);
    return () => { window.clearTimeout(timer); window.removeEventListener('keydown', onKey); };
  }, [phase]);

  useEffect(() => {
    const node = scroller.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages, busy, phase]);

  // A click anywhere outside the panel and its button closes the chat — the
  // usual behaviour of a floating assistant, and the quickest way back to the
  // page underneath. Clicks on the button itself are its own toggle.
  useEffect(() => {
    if (phase !== 'open') return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (panelRef.current?.contains(target)) return;
      if ((target as Element).closest?.('.dz-chat-fab, .dz-chat-nudge')) return;
      setPhase('closed');
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [phase]);

  // Reopening the panel picks up anything sent in the inline chat meanwhile.
  const wasOpen = useRef(phase === 'open');
  useEffect(() => {
    if (phase === 'open' && !wasOpen.current) void chat.refresh();
    wasOpen.current = phase === 'open';
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!profile?.enabled) return null;

  // `configured` is the server's answer (does it hold a provider key); a 503
  // setupRequired from an actual send confirms it. The allowance itself is an
  // operator setting, so the UI only reacts when the server reports it reached.
  const limitReached = limitHit;
  const setup = !profile.configured || needsSetup;
  const composerDisabled = busy || limitReached || setup;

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
        {phase === 'open' ? <Icon name="close" size={18} /> : <><span className="dz-chat-fab-glow" aria-hidden="true" /><Icon name="spark" size={18} /><span className="dz-chat-fab-label">Ask {profile.name}</span></>}
      </button>

      {phase === 'open' && (
        <section className="dz-chat-panel" aria-label={`${profile.name} chat`} ref={panelRef}>
          <header className="dz-chat-head">
            <span className="dz-chat-avatar" aria-hidden="true"><Icon name="spark" size={15} /></span>
            <div>
              <strong>{profile.name}</strong>
              <span><i className="status-dot" />{profile.description}</span>
            </div>
            {!setup && <span className="dz-chat-availability"><i />Online</span>}
            <button type="button" className="dz-chat-close" onClick={() => setPhase('closed')} aria-label="Close chat"><Icon name="close" size={15} /></button>
          </header>

          <div className="dz-chat-log" ref={scroller} aria-live="polite">
            <div className="dz-chat-msg assistant dz-chat-welcome dz-chat-pop">
              <span className="dz-chat-bubble">
                <span className="dz-chat-greeting">WELCOME / {profile.name.toUpperCase()}</span>
                {profile.welcome.split('\n').filter(Boolean).map((line, index) => <span key={index}>{line}</span>)}
              </span>
            </div>

            {setup && (
              <div className="dz-chat-setup" role="status">
                <Icon name="lock" size={15} />
                <div>
                  <strong>Devzard AI is warming up.</strong>
                  <p>It will be back in a moment. Meanwhile: <a href={`mailto:${profile.contactEmail}`}>{profile.contactEmail}</a></p>
                </div>
              </div>
            )}

            {restoring && messages.length === 0 && (
              <div className="dz-chat-restoring" role="status"><i /><span>Restoring your conversation…</span></div>
            )}

            {!setup && profile.quickReplies.length > 0 && messages.length === 0 && !restoring && (
              <div className="dz-chat-quick">
                {profile.quickReplies.map(reply => (
                  <button key={reply} type="button" disabled={composerDisabled} onClick={() => void send(reply)}>{reply}</button>
                ))}
              </div>
            )}

            {messages.map((message, index) => (
              <div className={`dz-chat-msg ${message.role} dz-chat-pop`} key={`${message.time}-${index}`}>
                <span className="dz-chat-bubble">{message.content}</span>
              </div>
            ))}

            {busy && <div className="dz-chat-msg assistant"><span className="dz-chat-bubble dz-chat-typing"><i /><i /><i /></span></div>}

            {limitReached && (
              <div className="dz-chat-limit" role="status">
                <Icon name="spark" size={15} />
                <div>
                  <strong>Thanks for the conversation.</strong>
                  <p>The team picks it up from here. Want a real answer sooner?</p>
                  <p className="dz-chat-limit-cta">
                    <a href={`mailto:${profile.contactEmail}?subject=${encodeURIComponent('Project inquiry from the Devzard chat')}`}>Email {profile.contactEmail}</a> or <a href="/#contact">start a project</a>.
                  </p>
                </div>
              </div>
            )}

            {error && !limitReached && <p className="dz-chat-error" role="alert">{error}</p>}
          </div>

          <form className="dz-chat-composer" onSubmit={event => { event.preventDefault(); void send(input); }}>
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
              placeholder={setup ? 'Chat is offline right now' : limitReached ? 'Thanks — the team will follow up' : 'What are you building?'}
              aria-label="Message the assistant"
              disabled={composerDisabled}
            />
            <button type="submit" disabled={composerDisabled || !input.trim()} aria-label="Send message"><Icon name="arrow" size={15} /></button>
          </form>

          <footer className="dz-chat-foot">
            <i className="status-dot" /> Devzard AI
            <span>{restored ? 'Conversation saved' : 'AI assistant'}</span>
          </footer>
        </section>
      )}
    </div>
  );
}
