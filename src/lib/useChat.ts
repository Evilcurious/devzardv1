import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../cms/client';
import type { ChatMessage, ChatProfile } from '../cms/types';

/**
 * Devzard AI — the conversation engine behind the floating widget and the
 * inline chat panel on the homepage.
 *
 * The transcript lives in Postgres, keyed by an httpOnly visitor cookie, so
 * the visitor's message allowance cannot be reset by clearing a local counter
 * — and the same history comes back after a reload, in a new tab, on a return
 * visit, and in whichever surface the visitor happens to use.
 */

const STORAGE_KEY = 'dz_chat_conversation';

export type ChatHistory = {
  conversationId: string;
  messages: ChatMessage[];
  remaining: number | null;
  resetAt: string | null;
  updatedAt: string | null;
};

export function minutesUntil(iso: string | null) {
  if (!iso) return 0;
  return Math.max(1, Math.round((new Date(iso).getTime() - Date.now()) / 60000));
}

export function timeAgo(iso: string) {
  const minutes = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h`;
  return `${Math.round(hours / 24)} d`;
}

export function useChat(onOpen?: () => void) {
  const [profile, setProfile] = useState<ChatProfile | null>(null);
  // Distinguishes "still fetching" from "could not fetch" so a surface can
  // show a calm offline card instead of an empty skeleton forever.
  const [unavailable, setUnavailable] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [conversationId, setConversationId] = useState('');
  const [remaining, setRemaining] = useState<number | null>(null);
  const [resetAt, setResetAt] = useState<string | null>(null);
  const [limitHit, setLimitHit] = useState(false);
  const [restored, setRestored] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);

  const persist = useCallback((id: string) => {
    setConversationId(id);
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ id })); } catch { /* storage may be blocked */ }
  }, []);

  const applyHistory = useCallback((history: ChatHistory) => {
    const seen = history.messages.filter(item => item.role !== 'system');
    setMessages(seen);
    setRestored(seen.length > 0);
    setRemaining(history.remaining);
    setResetAt(history.resetAt);
    setLimitHit(history.remaining === 0);
    if (history.conversationId) persist(history.conversationId);
  }, [persist]);

  const refresh = useCallback(async () => {
    setRestoring(true);
    try { applyHistory(await api.chatHistory() as ChatHistory); }
    catch { /* keep whatever is on screen */ }
    finally { setRestoring(false); }
  }, [applyHistory]);

  useEffect(() => {
    let active = true;
    setUnavailable(false);
    api.chatPublic()
      .then(result => { if (active) setProfile(result as ChatProfile); })
      .catch(() => { if (!active) return; setProfile(null); setUnavailable(true); });
    try {
      const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null') as { id?: string } | null;
      if (saved?.id) setConversationId(saved.id);
    } catch { /* ignore an unreadable cache */ }
    return () => { active = false; };
  }, []);

  // Pull the transcript once the profile is known (a reload), then again each
  // time a surface opens; the open callback is optional (the widget uses it to
  // close an open dialog first).
  const booted = useRef(false);
  useEffect(() => {
    if (booted.current || !profile) return;
    booted.current = true;
    void refresh();
  }, [profile, refresh]);

  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === 'visible') void refresh(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [refresh]);

  // The inline panel and the floating widget are two views of one transcript:
  // a message sent in either shows up in both without waiting for a reload.
  useEffect(() => {
    const onUpdated = (event: Event) => {
      const detail = (event as CustomEvent<ChatHistory>).detail;
      if (detail) applyHistory(detail);
    };
    window.addEventListener('dz-chat-updated', onUpdated);
    return () => window.removeEventListener('dz-chat-updated', onUpdated);
  }, [applyHistory]);

  const send = useCallback(async (raw: string) => {
    const text = raw.trim();
    if (!text || busy || limitHit) return;
    setBusy(true);
    setError('');
    setMessages(current => [...current, { role: 'user', content: text, time: new Date().toISOString() }]);
    setInput('');
    try {
      const result = await api.chatSend(conversationId, text) as {
        conversationId: string;
        messages: ChatMessage[];
        remaining: number | null;
        resetAt: string | null;
      };
      if (result.conversationId) persist(result.conversationId);
      const seen = result.messages.filter(item => item.role !== 'system');
      setMessages(seen);
      setRestored(seen.length > 0);
      setRemaining(result.remaining);
      setResetAt(result.resetAt);
      if (result.remaining === 0) setLimitHit(true);
      window.dispatchEvent(new CustomEvent('dz-chat-updated', {
        detail: { conversationId: result.conversationId, messages: seen, remaining: result.remaining, resetAt: result.resetAt, updatedAt: new Date().toISOString() },
      }));
    } catch (caught) {
      const typed = caught as Error & { limitReached?: boolean; resetAt?: string; setupRequired?: boolean };
      if (typed.limitReached) {
        setLimitHit(true);
        if (typed.resetAt) setResetAt(typed.resetAt);
        setRemaining(0);
      }
      if (typed.setupRequired) setNeedsSetup(true);
      setError(typed.message || 'The assistant could not answer just now.');
      // Drop the optimistic bubble: the server did not keep the message.
      setMessages(current => current.length && current[current.length - 1].role === 'user' ? current.slice(0, -1) : current);
    } finally {
      setBusy(false);
    }
  }, [busy, conversationId, limitHit, persist]);

  const openConversation = useCallback(() => {
    onOpen?.();
    void refresh();
  }, [onOpen, refresh]);

  return {
    profile,
    unavailable,
    messages,
    input,
    setInput,
    busy,
    error,
    remaining,
    resetAt,
    limitHit,
    restored,
    restoring,
    needsSetup,
    send,
    refresh,
    openConversation,
  };
}

export type ChatEngine = ReturnType<typeof useChat>;
