import { DATABASE_URL, hasDatabase } from '../env';
import { FileStorage } from './file';
import { PostgresStorage } from './postgres';
import type { Storage } from './types';

let instance: Storage | null = null;

/**
 * Receives every storage call. When a database is configured we still keep a
 * file-backed store behind it: if the database is unreachable (paused Supabase
 * project, network blip, wrong credentials) reads fall back to it and writes
 * are mirrored into it, so nothing is lost or silently replaced with seed data.
 * The next successful call resumes using Postgres as the source of truth.
 */
export class ResilientStorage implements Storage {
  private warned = false;

  constructor(private primary: Storage, private fallback: Storage) {}

  private async guard<T>(primaryCall: (store: Storage) => Promise<T>, fallbackCall: (store: Storage) => Promise<T>): Promise<T> {
    try {
      return await primaryCall(this.primary);
    } catch (error) {
      if (!this.warned) {
        this.warned = true;
        console.warn(`[devzard] database unavailable, using local fallback: ${(error as Error).message}`);
      }
      return fallbackCall(this.fallback);
    }
  }

  async init() {
    // Both sides are best-effort: a read-only disk (serverless) or a paused
    // database must never stop the API from booting and answering requests.
    await this.fallback.init().catch(() => undefined);
    await this.primary.init().catch(error => {
      this.warned = true;
      console.warn(`[devzard] database init failed: ${(error as Error).message}`);
    });
  }

  // A fallback answering is not a healthy database: report it as unreachable
  // so /api/health never claims persistence it does not have.
  async ping() {
    try { return await this.primary.ping(); }
    catch { return false; }
  }

  readContent() { return this.guard(store => store.readContent(), store => store.readContent()); }

  async writeContent(content: unknown) {
    const saved = await this.primary.writeContent(content);
    await this.fallback.writeContent(saved).catch(() => undefined);
    return saved;
  }

  readAuth() { return this.guard(store => store.readAuth(), store => store.readAuth()); }

  async writeAuth(record: Parameters<Storage['writeAuth']>[0]) {
    await this.primary.writeAuth(record);
    await this.fallback.writeAuth(record).catch(() => undefined);
  }

  readSessions() { return this.guard(store => store.readSessions(), store => store.readSessions()); }

  async writeSessions(records: Parameters<Storage['writeSessions']>[0]) {
    await this.primary.writeSessions(records);
    await this.fallback.writeSessions(records).catch(() => undefined);
  }

  async appendAudit(event: Parameters<Storage['appendAudit']>[0]) {
    await this.primary.appendAudit(event).catch(() => this.fallback.appendAudit(event));
    await this.fallback.appendAudit(event).catch(() => undefined);
  }

  readAudit(limit?: number) { return this.guard(store => store.readAudit(limit), store => store.readAudit(limit)); }

  async saveMedia(record: Parameters<Storage['saveMedia']>[0]) {
    await this.primary.saveMedia(record);
    await this.fallback.saveMedia(record).catch(() => undefined);
  }

  getMedia(id: string) { return this.guard(store => store.getMedia(id), store => store.getMedia(id)); }

  async deleteMedia(id: string) {
    await this.primary.deleteMedia(id).catch(() => this.fallback.deleteMedia(id));
    await this.fallback.deleteMedia(id).catch(() => undefined);
  }

  readChatSettings() { return this.guard(store => store.readChatSettings(), store => store.readChatSettings()); }

  async writeChatSettings(value: string) {
    // Chat data is the visitor's history: never drop it because the database blinked.
    await this.primary.writeChatSettings(value).catch(() => this.fallback.writeChatSettings(value));
  }

  readChatConversations(limit?: number) { return this.guard(store => store.readChatConversations(limit), store => store.readChatConversations(limit)); }

  async writeChatConversations(conversations: Parameters<Storage['writeChatConversations']>[0]) {
    await this.primary.writeChatConversations(conversations).catch(() => this.fallback.writeChatConversations(conversations));
  }
}

export function getStorage(): Storage {
  if (instance) return instance;
  instance = hasDatabase ? new ResilientStorage(new PostgresStorage(DATABASE_URL), new FileStorage()) : new FileStorage();
  return instance;
}

export type { AuditEvent, AuthRecord, MediaRecord, SessionRecord, Storage } from './types';
export { publicContent } from './types';
