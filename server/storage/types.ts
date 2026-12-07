import type { CmsContent } from '../../src/cms/types';

export interface AuthRecord {
  id: string;
  email: string;
  passwordHash: string;
  failed: number;
  lockedUntil: number;
  totpSecret: string | null;
}

export interface SessionRecord {
  id: string;
  userId: string;
  csrf: string;
  expires: number;
  created: number;
}

export interface AuditEvent {
  time: string;
  userId: string;
  action: string;
  resource: string;
  ok: boolean;
}

export interface MediaRecord {
  id: string;
  url: string;
  pathname: string;
  contentType: string;
  size: number;
  createdAt: string;
}

export interface Storage {
  init(): Promise<void>;
  /** Round-trip to the backing store; false when the database is unusable. */
  ping(): Promise<boolean>;
  readContent(): Promise<CmsContent>;
  writeContent(content: unknown): Promise<CmsContent>;
  readAuth(): Promise<AuthRecord | null>;
  writeAuth(record: AuthRecord): Promise<void>;
  readSessions(): Promise<SessionRecord[]>;
  writeSessions(records: SessionRecord[]): Promise<void>;
  appendAudit(event: AuditEvent): Promise<void>;
  readAudit(limit?: number): Promise<AuditEvent[]>;
  saveMedia(record: MediaRecord): Promise<void>;
  getMedia(id: string): Promise<MediaRecord | null>;
  deleteMedia(id: string): Promise<void>;
  readChatSettings(): Promise<string | null>;
  writeChatSettings(value: string): Promise<void>;
  readChatConversations(limit?: number): Promise<ChatConversation[]>;
  writeChatConversations(conversations: ChatConversation[]): Promise<void>;
}

export function publicContent(content: CmsContent): CmsContent {
  return {
    ...content,
    projects: content.projects.filter(item => item.published),
    products: content.products.filter(item => item.published && item.status !== 'archived'),
    services: content.services.filter(item => item.published),
    technologies: content.technologies.filter(item => item.published),
    team: content.team.filter(item => item.published),
    testimonials: content.testimonials.filter(item => item.published),
  };
}

export type ChatRole = 'system' | 'user' | 'assistant';

export interface ChatMessage {
  role: ChatRole;
  content: string;
  time: string;
}

export interface ChatVisitor {
  id: string;
  ip: string;
  userAgent: string;
  firstSeen: string;
  lastSeen: string;
  messageCount: number;
}

export interface ChatConversation {
  id: string;
  visitor: ChatVisitor;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}
