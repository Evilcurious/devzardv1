import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { SEED } from '../../src/cms/seed';
import type { CmsContent } from '../../src/cms/types';
import { contentSchema } from '../validate';
import type { AuditEvent, AuthRecord, ChatConversation, MediaRecord, SessionRecord, Storage } from './types';

const root = path.join(process.cwd(), 'server', 'data');
const contentFile = path.join(root, 'content.json');
const authFile = path.join(root, 'auth.json');
const sessionFile = path.join(root, 'sessions.json');
const auditFile = path.join(root, 'audit.jsonl');
const mediaFile = path.join(root, 'media.json');
const chatSettingsFile = path.join(root, 'chat-settings.json');
const chatInboxFile = path.join(root, 'chat-inbox.json');

let writeChain = Promise.resolve();
function queued(work: () => Promise<void>) {
  writeChain = writeChain.then(work, work);
  return writeChain;
}

async function atomicWrite(file: string, data: string) {
  await mkdir(path.dirname(file), { recursive: true });
  const temp = `${file}.${process.pid}.tmp`;
  await writeFile(temp, data, 'utf8');
  await rename(temp, file);
}

// Vercel's serverless filesystem is read-only (EROFS). Treat an unwritable
// disk as "no local cache" instead of failing: the database is the source of
// truth there, and a thrown write must never take the API down.
let diskWritable: boolean | null = null;

async function safeWrite(file: string, data: string): Promise<void> {
  if (diskWritable === false) return;
  try {
    await atomicWrite(file, data);
    diskWritable = true;
  } catch (error) {
    diskWritable = false;
    console.warn(`[devzard] local cache unavailable (${(error as NodeJS.ErrnoException).code ?? 'error'}); continuing without it.`);
  }
}

export class FileStorage implements Storage {
  async init() {
    try {
      await mkdir(root, { recursive: true });
      await readFile(contentFile, 'utf8');
    } catch {
      await safeWrite(contentFile, JSON.stringify({ ...SEED, updatedAt: new Date().toISOString() }, null, 2));
    }
  }

  async ping(): Promise<boolean> {
    return true;
  }

  async readContent(): Promise<CmsContent> {
    try {
      const parsed = JSON.parse(await readFile(contentFile, 'utf8'));
      const result = contentSchema.safeParse(parsed);
      if (result.success) return result.data as unknown as CmsContent;
    } catch { /* fall through to seed */ }
    return { ...SEED, updatedAt: new Date().toISOString() };
  }

  async writeContent(content: unknown): Promise<CmsContent> {
    const checked = contentSchema.parse({ ...(content as object), updatedAt: new Date().toISOString() });
    await queued(() => safeWrite(contentFile, JSON.stringify(checked, null, 2)));
    return checked as unknown as CmsContent;
  }

  async readAuth(): Promise<AuthRecord | null> {
    try { return JSON.parse(await readFile(authFile, 'utf8')) as AuthRecord; }
    catch { return null; }
  }

  writeAuth(record: AuthRecord): Promise<void> {
    return queued(() => safeWrite(authFile, JSON.stringify(record)));
  }

  async readSessions(): Promise<SessionRecord[]> {
    try {
      const all = JSON.parse(await readFile(sessionFile, 'utf8')) as SessionRecord[];
      return all.filter(item => item.expires > Date.now());
    } catch { return []; }
  }

  writeSessions(records: SessionRecord[]): Promise<void> {
    const live = records.filter(item => item.expires > Date.now());
    return queued(() => atomicWrite(sessionFile, JSON.stringify(live)));
  }

  appendAudit(event: AuditEvent): Promise<void> {
    return queued(async () => {
      await mkdir(root, { recursive: true });
      await writeFile(auditFile, `${JSON.stringify(event)}\n`, { encoding: 'utf8', flag: 'a' });
    });
  }

  async readAudit(limit = 100): Promise<AuditEvent[]> {
    try {
      const lines = (await readFile(auditFile, 'utf8')).trim().split('\n').filter(Boolean);
      return lines.slice(-limit).map(line => JSON.parse(line) as AuditEvent).reverse();
    } catch { return []; }
  }

  private async readMedia(): Promise<MediaRecord[]> {
    try { return JSON.parse(await readFile(mediaFile, 'utf8')) as MediaRecord[]; }
    catch { return []; }
  }

  async saveMedia(record: MediaRecord): Promise<void> {
    const all = await this.readMedia();
    await queued(() => safeWrite(mediaFile, JSON.stringify([...all.filter(item => item.id !== record.id), record])));
  }

  async getMedia(id: string): Promise<MediaRecord | null> {
    return (await this.readMedia()).find(item => item.id === id) ?? null;
  }

  async deleteMedia(id: string): Promise<void> {
    const all = await this.readMedia();
    await queued(() => safeWrite(mediaFile, JSON.stringify(all.filter(item => item.id !== id))));
  }

  async readChatSettings(): Promise<string | null> {
    try { return await readFile(chatSettingsFile, 'utf8'); }
    catch { return null; }
  }

  writeChatSettings(value: string): Promise<void> {
    return queued(() => safeWrite(chatSettingsFile, value));
  }

  async readChatConversations(limit = 200): Promise<ChatConversation[]> {
    try {
      const all = JSON.parse(await readFile(chatInboxFile, 'utf8')) as ChatConversation[];
      return all.slice(0, limit);
    } catch { return []; }
  }

  writeChatConversations(conversations: ChatConversation[]): Promise<void> {
    return queued(() => safeWrite(chatInboxFile, JSON.stringify(conversations.slice(0, 300))));
  }
}
