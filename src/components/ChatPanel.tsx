import { useEffect, useRef, useState } from 'react';
import { useChat } from '../lib/useChat';
import { Icon } from './ui';

/**
 * Devzard AI — the inline chat panel.
 *
 * One section, one conversation: the welcome message, the visitor's messages
 * as they arrive, the composer, and the 3-per-24-hours allowance. Same
 * transcript, cookie and server-side limit as the floating widget, so a
 * message sent here shows up there and survives a reload.
 *
 * `compact` (the homepage band) renders the panel immediately and hides the
 * secondary chrome; the product page shows the full panel plus setup notes.
 */
export function ChatPanel({ compact = false }: { compact?: boolean }) {
  const chat = useChat();
  const scroller = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const node = scroller.current;
    if (node) node.scrollTo({ top: node.scrollHeight, behavior: 'smooth' });
  }, [chat.messages, chat.busy]);

  useEffect(() => {
    const timer = window.setTimeout(() => setEntered(true), 120);
    return () => window.clearTimeout(timer);
  }, []);

  const { profile, unavailable, messages, input, setInput, busy, error, limitHit, restored, restoring, needsSetup, send } = chat;
  if (!profile) {
    return (
      <section className={`dz-chat-inline${compact ? ' is-compact' : ''}`} aria-busy={!unavailable}>
        <div className="dz-chat-inline-body">
          {unavailable ? (
            <div className="dz-chat-offline" role="status">
              <Icon name="spark" size={16} />
              <div>
                <strong>Devzard AI is offline for a moment.</strong>
                <p>Please try again in a minute, or <a href="mailto:devzardpk@gmail.com">email the team</a> — a person will answer.</p>
              </div>
            </div>
          ) : <span className="dz-chat-inline-load" />}
        </div>
      </section>
    );
  }
  if (!profile.enabled) return null;

  // `configured` is the server's answer (does it hold a provider key); a 503
  // setupRequired from an actual send confirms it. The allowance itself is an
  // operator setting, so the UI only reacts when the server reports it reached.
  const limitReached = limitHit;
  const setup = !profile.configured || needsSetup;
  const composerDisabled = busy || limitReached || setup;
  const lastAssistant = [...messages].reverse().find(item => item.role === 'assistant');

  return (
    <section className={`dz-chat-inline${compact ? ' is-compact' : ''}${entered ? ' is-in' : ''}`} aria-label={`${profile.name} chat`}>
      <header className="dz-chat-inline-head">
        <span className="dz-chat-avatar" aria-hidden="true"><Icon name="spark" size={15} /></span>
        <div>
          <strong>{profile.name}</strong>
          <span><i className="status-dot" />{profile.description}</span>
        </div>
        {!setup && <span className="dz-chat-availability"><i />Online</span>}
      </header>

      <div className="dz-chat-inline-body" ref={scroller} aria-live="polite">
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
              <p>
                It will be back in a moment. In the meantime, <a href={`mailto:${profile.contactEmail}`}>email the team</a>
                {' '}or <a href="/#contact">tell us about the project</a>.
              </p>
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

        {busy && (
          <div className="dz-chat-msg assistant">
            <span className="dz-chat-bubble dz-chat-typing"><i /><i /><i /></span>
          </div>
        )}

        {!compact && lastAssistant && !busy && (
          <p className="dz-chat-inline-foot"><i className="status-dot" />Saved to your conversation</p>
        )}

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
        <button type="submit" disabled={composerDisabled || !input.trim()} aria-label="Send message"><Icon name="arrow" size={16} /></button>
      </form>

      <footer className="dz-chat-inline-footer">
        <span><i className="status-dot" />Devzard AI</span>
        <span>{restored ? 'Conversation saved' : 'AI assistant'}</span>
      </footer>
    </section>
  );
}
