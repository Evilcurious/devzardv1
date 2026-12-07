import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import cookieParser from 'cookie-parser';
import express, { type NextFunction, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { SUPABASE_DATABASE_URL, hasDatabase, isProduction } from './env';
import { MAX_UPLOAD, removeUpload, storeUpload, streamLocalMedia } from './media';
import { withResolvedMedia } from './resolve';
import { sessionSecret } from './secret';
import { getStorage, publicContent, type SessionRecord } from './storage/index';
import type { ChatConversation } from './storage/types';
import { contentSchema, credentialsSchema, passwordChangeSchema } from './validate';
import {
  DEFAULT_CHAT_CONFIG,
  chatConfigSchema,
  MAX_STORED_CONVERSATIONS,
  PROVIDER_PRESETS,
  buildSystemPrompt,
  callProvider,
  conversationTitle,
  deleteConversation,
  loadConversation,
  maskConfig,
  mergeSecret,
  messagesInWindow,
  probeProvider,
  publicChatProfile,
  listProviderModels,
  readChatConfig,
  saveConversation,
  windowResetAt,
  writeChatConfig,
} from './chatbot';

const COOKIE = 'dz_session';
const CSRF_COOKIE = 'dz_csrf';
const SESSION_MS = 8 * 60 * 60 * 1000;
const IDLE_MS = 30 * 60 * 1000;
const BCRYPT_ROUNDS = 12;
const MAX_FAILED = 8;
const LOCK_MS = 15 * 60 * 1000;
const CHAT_COOKIE = 'dz_chat_visitor';
const CHAT_COOKIE_MS = 365 * 24 * 60 * 60 * 1000;

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      adminId?: string;
    }
  }
}

function token(bytes = 32) {
  return randomBytes(bytes).toString('base64url');
}

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function fail(res: Response, status: number, message: string) {
  res.status(status).json({ error: message });
}

async function loadSession(req: Request) {
  const id = req.cookies?.[COOKIE];
  if (!id || typeof id !== 'string') return null;
  const storage = getStorage();
  const sessions = await storage.readSessions();
  const record = sessions.find(item => item.id === id && item.expires > Date.now());
  if (!record) return null;
  if (Date.now() - record.created > SESSION_MS) {
    await storage.writeSessions(sessions.filter(item => item.id !== id));
    return null;
  }
  record.expires = Date.now() + IDLE_MS;
  await storage.writeSessions(sessions);
  return record;
}

async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const session = await loadSession(req);
    if (!session) return fail(res, 401, 'Authentication required.');
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      const header = String(req.headers['x-csrf-token'] || '');
      const cookie = String(req.cookies?.[CSRF_COOKIE] || '');
      if (!header || !cookie || !safeEqual(header, cookie) || !safeEqual(header, session.csrf)) {
        return fail(res, 403, 'Request could not be verified.');
      }
    }
    req.adminId = session.userId;
    next();
  } catch {
    fail(res, 500, 'Something went wrong.');
  }
}

function setSessionCookies(res: Response, session: SessionRecord, secure: boolean) {
  const base = { httpOnly: true, sameSite: 'strict' as const, secure, path: '/', maxAge: IDLE_MS };
  res.cookie(COOKIE, session.id, base);
  res.cookie(CSRF_COOKIE, session.csrf, { ...base, httpOnly: false });
}

async function startSession(res: Request, response: Response, userId: string) {
  const storage = getStorage();
  const sessions = (await storage.readSessions()).filter(item => item.userId !== userId || item.expires > Date.now());
  const session: SessionRecord = { id: token(), userId, csrf: token(), expires: Date.now() + IDLE_MS, created: Date.now() };
  await storage.writeSessions([...sessions, session]);
  setSessionCookies(response, session, res.secure || isProduction);
  return session;
}

async function audit(userId: string, action: string, resource: string, ok: boolean) {
  try { await getStorage().appendAudit({ time: new Date().toISOString(), userId, action, resource, ok }); }
  catch { /* audit must never break the request */ }
}

export function createApp(options: { serveStatic?: boolean } = {}) {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
        connectSrc: ["'self'", 'https:'],
        frameSrc: ["'self'", 'https://www.deephq.online'],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
    frameguard: { action: 'deny' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    hsts: isProduction ? { maxAge: 63072000, includeSubDomains: true } : false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }));
  app.use((_req, res, next) => {
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });
  app.use(cookieParser());
  app.use((req, res, next) => {
    const type = String(req.headers['content-type'] || '');
    if (type.startsWith('image/') || type.includes('multipart/')) return next();
    express.json({ limit: '1mb' })(req, res, next);
  });

  const loginLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: true, legacyHeaders: false, message: { error: 'Invalid credentials' } });
  const writeLimit = rateLimit({ windowMs: 60 * 1000, limit: 40, standardHeaders: true, legacyHeaders: false });
  const uploadLimit = rateLimit({ windowMs: 10 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false });

  // Secret-free status page: which store is active and whether it answers.
  // Useful after a deploy to confirm the database is really connected.
  app.get('/api/health', async (_res, res) => {
    const started = Date.now();
    let reachable = false;
    try { reachable = await getStorage().ping(); } catch { reachable = false; }
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      storage: SUPABASE_DATABASE_URL ? 'supabase' : hasDatabase ? 'postgres' : 'file',
      databaseReachable: reachable,
      latencyMs: Date.now() - started,
      chatPersistence: SUPABASE_DATABASE_URL || hasDatabase ? (reachable ? 'database' : 'local-fallback') : 'file',
      checkedAt: new Date().toISOString(),
    });
  });

  app.get('/api/content', async (_req, res) => {
    try {
      const content = await withResolvedMedia(publicContent(await getStorage().readContent()));
      res.json(content);
    } catch (error) {
      console.error('content read failed:', (error as Error).message);
      fail(res, 500, 'Content is temporarily unavailable.');
    }
  });

  app.get('/api/media/:id', async (req, res) => {
    const id = String(req.params.id || '');
    if (!/^[\w-]+$/.test(id)) return fail(res, 400, 'Invalid file.');
    const served = await streamLocalMedia(id, res).catch(() => false);
    if (!served) fail(res, 404, 'Not found.');
  });

  app.get('/api/admin/setup-needed', async (_req, res) => {
    try { res.json({ needed: !(await getStorage().readAuth()) }); }
    catch { fail(res, 500, 'Something went wrong.'); }
  });

  app.get('/api/admin/session', async (req, res) => {
    try {
      const session = await loadSession(req);
      if (!session) return fail(res, 401, 'Authentication required.');
      const auth = await getStorage().readAuth();
      res.json({ email: auth?.email || '', csrf: session.csrf, totpEnabled: Boolean(auth?.totpSecret) });
    } catch { fail(res, 500, 'Something went wrong.'); }
  });

  app.post('/api/admin/setup', loginLimit, async (req, res) => {
    try {
      const storage = getStorage();
      if (await storage.readAuth()) return fail(res, 403, 'Invalid credentials');
      const body = credentialsSchema.parse(req.body);
      const record = { id: randomUUID(), email: body.email.trim().toLowerCase(), passwordHash: await bcrypt.hash(body.password, BCRYPT_ROUNDS), failed: 0, lockedUntil: 0, totpSecret: null };
      await storage.writeAuth(record);
      const session = await startSession(req, res, record.id);
      await audit(record.id, 'setup', 'admin', true);
      res.json({ email: record.email, csrf: session.csrf });
    } catch {
      fail(res, 400, 'Invalid credentials');
    }
  });

  app.post('/api/admin/login', loginLimit, async (req, res) => {
    const storage = getStorage();
    let auth = null;
    try {
      const body = credentialsSchema.parse(req.body);
      auth = await storage.readAuth();
      if (!auth || auth.lockedUntil > Date.now()) {
        if (auth) await audit(auth.id, 'login', 'admin', false);
        return fail(res, 401, 'Invalid credentials');
      }
      const match = await bcrypt.compare(body.password, auth.passwordHash);
      if (!match || body.email.trim().toLowerCase() !== auth.email) {
        const failed = auth.failed + 1;
        await storage.writeAuth({ ...auth, failed, lockedUntil: failed >= MAX_FAILED ? Date.now() + LOCK_MS : 0 });
        await audit(auth.id, 'login', 'admin', false);
        return fail(res, 401, 'Invalid credentials');
      }
      await storage.writeAuth({ ...auth, failed: 0, lockedUntil: 0 });
      const session = await startSession(req, res, auth.id);
      await audit(auth.id, 'login', 'admin', true);
      res.json({ email: auth.email, csrf: session.csrf });
    } catch {
      fail(res, 401, 'Invalid credentials');
    }
  });

  app.post('/api/admin/logout', requireAdmin, async (req, res) => {
    try {
      const id = req.cookies?.[COOKIE];
      const storage = getStorage();
      await storage.writeSessions((await storage.readSessions()).filter(item => item.id !== id));
      res.clearCookie(COOKIE, { path: '/' });
      res.clearCookie(CSRF_COOKIE, { path: '/' });
      await audit(req.adminId || '', 'logout', 'admin', true);
      res.json({ ok: true });
    } catch { fail(res, 500, 'Something went wrong.'); }
  });

  app.get('/api/admin/content', requireAdmin, async (_req, res) => {
    try { res.json(await withResolvedMedia(await getStorage().readContent())); }
    catch { fail(res, 500, 'Something went wrong.'); }
  });

  app.put('/api/admin/content', writeLimit, requireAdmin, async (req, res) => {
    try {
      const content = contentSchema.parse(req.body);
      const saved = await getStorage().writeContent(content);
      await audit(req.adminId || '', 'content.update', 'content', true);
      res.json(await withResolvedMedia(saved));
    } catch (error) {
      if ((error as { name?: string }).name === 'ZodError') return fail(res, 400, 'The submitted content was not valid.');
      console.error('content write failed:', (error as Error).message);
      fail(res, 500, 'Something went wrong.');
    }
  });

  app.post('/api/admin/password', loginLimit, requireAdmin, async (req, res) => {
    try {
      const body = passwordChangeSchema.parse(req.body);
      const storage = getStorage();
      const auth = await storage.readAuth();
      if (!auth || !(await bcrypt.compare(body.current, auth.passwordHash))) return fail(res, 401, 'Invalid credentials');
      await storage.writeAuth({ ...auth, passwordHash: await bcrypt.hash(body.next, BCRYPT_ROUNDS), failed: 0, lockedUntil: 0 });
      const keep = req.cookies?.[COOKIE];
      await storage.writeSessions((await storage.readSessions()).filter(item => item.id === keep));
      await audit(auth.id, 'password.change', 'admin', true);
      res.json({ ok: true });
    } catch {
      fail(res, 400, 'Invalid credentials');
    }
  });

  app.get('/api/admin/audit', requireAdmin, async (_req, res) => {
    try { res.json(await getStorage().readAudit(80)); }
    catch { fail(res, 500, 'Something went wrong.'); }
  });

  app.post('/api/admin/upload', uploadLimit, requireAdmin, express.raw({ type: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'], limit: MAX_UPLOAD }), async (req, res) => {
    try {
      const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body || []);
      const record = await storeUpload(buffer);
      if (!record) return fail(res, 400, 'That file is not an allowed image.');
      await audit(req.adminId || '', 'upload', record.id, true);
      res.json({ id: record.id, url: record.url, type: record.contentType });
    } catch (error) {
      console.error('upload failed:', (error as Error).message);
      fail(res, 400, 'That file could not be uploaded.');
    }
  });

  app.delete('/api/admin/media/:id', writeLimit, requireAdmin, async (req, res) => {
    try {
      const id = String(req.params.id || '');
      if (!/^[\w-]+$/.test(id)) return fail(res, 400, 'Invalid file.');
      await removeUpload(id);
      await audit(req.adminId || '', 'upload.delete', id, true);
      res.json({ ok: true });
    } catch { fail(res, 500, 'Something went wrong.'); }
  });

  /* ── Public chatbot ──────────────────────────────────────────────────── */

  const chatLimit = rateLimit({ windowMs: 10 * 60 * 1000, limit: 40, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many messages. Please try again in a few minutes.' } });

  const chatOfflineProfile = () => ({ enabled: false, configured: false, name: 'Devzard AI', description: 'Chatbot integration for your website', welcome: DEFAULT_CHAT_CONFIG.welcome, quickReplies: [], contactEmail: 'devzardpk@gmail.com', contactPhone: '' });

  app.get('/api/chat/public', async (_req, res) => {
    try {
      const config = await readChatConfig();
      const content = await getStorage().readContent();
      res.json(publicChatProfile(config, content));
    } catch {
      res.json(chatOfflineProfile());
    }
  });

  /**
   * The visitor's side of the conversation, restored on every page load.
   *
   * The browser only ever holds an httpOnly cookie; the transcript lives in
   * Postgres, so a reload, a new tab or a return visit shows the same history
   * and the remaining message allowance — including the limit reached state —
   * instead of starting over.
   */
  app.get('/api/chat/history', async (req, res) => {
    try {
      const config = await readChatConfig();
      const visitorId = String(req.cookies?.[CHAT_COOKIE] || '');
      let conversation: ChatConversation | null = null;
      if (/^[\w-]{16,64}$/.test(visitorId)) {
        const all = await getStorage().readChatConversations(MAX_STORED_CONVERSATIONS);
        conversation = all.find(item => item.visitor.id === visitorId) ?? null;
      }
      const messages = (conversation?.messages ?? []).filter(item => item.role !== 'system');
      const used = conversation ? messagesInWindow(conversation.messages, config.windowHours) : 0;
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        conversationId: conversation?.id ?? '',
        messages,
        remaining: config.messageLimit > 0 ? Math.max(0, config.messageLimit - used) : null,
        limit: config.messageLimit,
        windowHours: config.windowHours,
        resetAt: conversation ? windowResetAt(conversation.messages, config.windowHours) : null,
        updatedAt: conversation?.updatedAt ?? null,
      });
    } catch {
      res.json({ conversationId: '', messages: [], remaining: null, limit: 3, windowHours: 24, resetAt: null, updatedAt: null });
    }
  });

  app.post('/api/chat', chatLimit, async (req, res) => {
    const body = req.body as { id?: unknown; message?: unknown };
    const message = typeof body?.message === 'string' ? body.message.trim().slice(0, 1200) : '';
    if (message.length < 1) return fail(res, 400, 'Write a message first.');
    try {
      const config = await readChatConfig();
      if (!config.enabled) return fail(res, 503, 'The assistant is offline right now. Please email us instead.');
      if (!config.apiKey && !(config.provider === 'custom' && config.baseUrl)) return res.status(503).json({
        error: 'Devzard AI is warming up right now. Email devzardpk@gmail.com and the team will answer directly.',
        setupRequired: true,
        configured: false,
      });

      let visitorId = String(req.cookies?.[CHAT_COOKIE] || '');
      if (!/^[\w-]{16,64}$/.test(visitorId)) {
        visitorId = randomBytes(18).toString('base64url');
        res.cookie(CHAT_COOKIE, visitorId, {
          httpOnly: true,
          sameSite: 'lax',
          secure: req.secure || isProduction,
          path: '/',
          maxAge: CHAT_COOKIE_MS,
        });
      }

      let conversation: ChatConversation | null = null;
      const requested = typeof body?.id === 'string' && /^[\w-]{1,64}$/.test(body.id) ? body.id : '';
      if (requested) {
        const candidate = await loadConversation(requested);
        if (candidate && candidate.visitor.id === visitorId) conversation = candidate;
      }
      if (!conversation) {
        const all = await getStorage().readChatConversations(MAX_STORED_CONVERSATIONS);
        conversation = all.find(item => item.visitor.id === visitorId) ?? null;
      }
      const now = new Date().toISOString();
      if (!conversation) {
        conversation = {
          id: randomBytes(12).toString('base64url'),
          visitor: { id: visitorId, ip: '', userAgent: '', firstSeen: now, lastSeen: now, messageCount: 0 },
          title: 'New conversation',
          createdAt: now,
          updatedAt: now,
          messages: [],
        };
      }

      const used = messagesInWindow(conversation.messages, config.windowHours);
      if (config.messageLimit > 0 && used >= config.messageLimit) {
        const waitMs = new Date(windowResetAt(conversation.messages, config.windowHours) || now).getTime() - Date.now();
        const resetInMinutes = Math.max(1, Math.ceil(waitMs / 60000));
        return res.status(429).json({
          // Visitor-facing text stays free of the operator's allowance numbers.
          error: 'Thanks for the conversation — you have reached the message allowance for now. Email devzardpk@gmail.com and we will pick it up from here.',
          limitReached: true,
          limit: config.messageLimit,
          windowHours: config.windowHours,
          resetAt: windowResetAt(conversation.messages, config.windowHours),
          conversation: conversation.messages,
          resetInMinutes,
        });
      }

      conversation.messages.push({ role: 'user', content: message, time: now });
      conversation.visitor = {
        ...conversation.visitor,
        ip: String((req.headers['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim() || req.ip || ''),
        userAgent: String(req.headers['user-agent'] || '').slice(0, 220),
        lastSeen: now,
        messageCount: conversation.messages.filter(item => item.role === 'user').length,
      };
      conversation.title = conversationTitle(conversation.messages);

      const content = await getStorage().readContent();
      const system = buildSystemPrompt(config, content);
      const history = conversation.messages.slice(-16).map(item => ({ role: item.role, content: item.content, time: item.time }));
      const reply = await callProvider(config, [{ role: 'system' as const, content: system }, ...history]);

      if (!reply.ok) {
        // Do not keep the message that produced no answer; the visitor can retry.
        conversation.messages.pop();
        await saveConversation(conversation);
        console.error('chat provider failed:', reply.error);
        return res.status(502).json({
          error: 'Devzard AI could not answer just now. Please try again, or email devzardpk@gmail.com.',
          conversation: conversation.messages,
        });
      }

      conversation.messages.push({ role: 'assistant', content: reply.content, time: new Date().toISOString() });
      conversation.updatedAt = new Date().toISOString();
      conversation.visitor.lastSeen = conversation.updatedAt;
      await saveConversation(conversation);

      const remaining = config.messageLimit > 0 ? Math.max(0, config.messageLimit - messagesInWindow(conversation.messages, config.windowHours)) : null;
      res.json({
        conversationId: conversation.id,
        messages: conversation.messages,
        remaining,
        limit: config.messageLimit,
        windowHours: config.windowHours,
        resetAt: windowResetAt(conversation.messages, config.windowHours),
      });
    } catch (error) {
      console.error('chat failed:', (error as Error).message);
      fail(res, 500, 'Something went wrong. Please try again.');
    }
  });

  /* ── Admin chatbot ───────────────────────────────────────────────────── */

  app.get('/api/admin/chat', requireAdmin, async (_req, res) => {
    try {
      const config = await readChatConfig();
      const conversations = await getStorage().readChatConversations(MAX_STORED_CONVERSATIONS);
      res.json({
        config: maskConfig(config),
        conversations,
        presets: Object.entries(PROVIDER_PRESETS).map(([id, preset]) => ({ id, label: preset.label, baseUrl: preset.baseUrl, model: preset.model })),
      });
    } catch {
      fail(res, 500, 'Something went wrong.');
    }
  });

  app.put('/api/admin/chat', writeLimit, requireAdmin, async (req, res) => {
    try {
      const stored = await readChatConfig();
      const incoming = { ...DEFAULT_CHAT_CONFIG, ...(req.body as object) } as typeof DEFAULT_CHAT_CONFIG;
      const merged = mergeSecret(incoming, stored);
      merged.updatedAt = new Date().toISOString();
      const checked = chatConfigSchema.parse({ ...merged, updatedAt: '' });
      await writeChatConfig({ ...checked, updatedAt: merged.updatedAt });
      await audit(req.adminId || '', 'chatbot.config', 'chatbot', true);
      res.json({ config: maskConfig({ ...checked, updatedAt: merged.updatedAt }) });
    } catch (error) {
      if ((error as { name?: string }).name === 'ZodError') return fail(res, 400, 'Some chatbot settings were not valid.');
      console.error('chat settings write failed:', (error as Error).message);
      fail(res, 500, 'Something went wrong.');
    }
  });

  app.post('/api/admin/chat/test', writeLimit, requireAdmin, async (req, res) => {
    try {
      const stored = await readChatConfig();
      const incoming = { ...DEFAULT_CHAT_CONFIG, ...(req.body as { config?: object }).config } as typeof DEFAULT_CHAT_CONFIG;
      const merged = mergeSecret(incoming, stored);
      const result = await probeProvider(merged);
      await audit(req.adminId || '', 'chatbot.test', 'chatbot', result.ok);
      res.json(result);
    } catch (error) {
      fail(res, 500, (error as Error).message || 'The connection test failed.');
    }
  });

  /**
   * Models the current key can use. The admin form calls this the moment a key
   * (or base URL) is entered, so the operator picks from a real list instead of
   * guessing an id. A failure is not an error: the field stays free text.
   */
  app.post('/api/admin/chat/models', writeLimit, requireAdmin, async (req, res) => {
    try {
      const stored = await readChatConfig();
      const incoming = { ...DEFAULT_CHAT_CONFIG, ...(req.body as { config?: object }).config } as typeof DEFAULT_CHAT_CONFIG;
      const merged = mergeSecret(incoming, stored);
      const result = await listProviderModels(merged);
      res.json(result);
    } catch (error) {
      fail(res, 500, (error as Error).message || 'Could not list the models.');
    }
  });

  app.delete('/api/admin/chat/conversations/:id', writeLimit, requireAdmin, async (req, res) => {
    try {
      const id = String(req.params.id || '');
      if (!/^[\w-]{1,64}$/.test(id)) return fail(res, 400, 'Invalid conversation.');
      await deleteConversation(id);
      await audit(req.adminId || '', 'chatbot.conversation.delete', id, true);
      res.json({ ok: true });
    } catch {
      fail(res, 500, 'Something went wrong.');
    }
  });

  app.use('/api', (_req, res) => fail(res, 404, 'Not found.'));

  if (options.serveStatic) {
    const dist = path.join(process.cwd(), 'dist');
    app.use(express.static(dist, { index: false }));
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      res.sendFile(path.join(dist, 'index.html'));
    });
  }

  app.use((error: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error(error.message);
    if (!res.headersSent) fail(res, 500, 'Something went wrong.');
  });

  void sessionSecret();
  return app;
}
