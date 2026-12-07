import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { providerPreset, type AiProviderId } from '../src/ai/providers.ts';
import { aiProviderSchema, storedAiProviderSchema } from './validate.ts';

export interface StoredAiConfig {
  provider: AiProviderId;
  baseUrl: string;
  model: string;
  apiKey: string;
}

export interface AiProviderInput {
  provider: AiProviderId;
  baseUrl: string;
  model: string;
  apiKey?: string;
}

export interface PublicAiConfig {
  provider: AiProviderId;
  baseUrl: string;
  model: string;
  hasApiKey: boolean;
}

export const DEFAULT_AI_CONFIG: StoredAiConfig = {
  provider: 'custom',
  baseUrl: '',
  model: '',
  apiKey: '',
};

export function normalizeAiBaseUrl(value: string) {
  return value.trim().replace(/\/+$/, '');
}

export function publicAiConfig(config: StoredAiConfig): PublicAiConfig {
  return {
    provider: config.provider,
    baseUrl: config.baseUrl,
    model: config.model,
    hasApiKey: Boolean(config.apiKey),
  };
}

// An omitted key keeps the existing secret only when the provider and endpoint
// are unchanged. Changing either requires the admin to enter the key again, so
// a key cannot accidentally be forwarded to a different service.
export function resolveAiConfig(input: AiProviderInput, current: StoredAiConfig | null): StoredAiConfig {
  const parsed = aiProviderSchema.parse(input);
  const previous = current ? storedAiProviderSchema.parse(current) : null;
  const baseUrl = normalizeAiBaseUrl(parsed.baseUrl);
  const sameEndpoint = previous?.provider === parsed.provider && normalizeAiBaseUrl(previous.baseUrl) === baseUrl;
  const apiKey = parsed.apiKey !== undefined
    ? parsed.apiKey
    : sameEndpoint ? previous?.apiKey || '' : '';

  return storedAiProviderSchema.parse({
    provider: parsed.provider,
    baseUrl,
    model: parsed.model,
    apiKey,
  });
}

function privateIPv4(host: string) {
  const parts = host.split('.').map(Number);
  if (parts.length !== 4 || parts.some(part => !Number.isInteger(part) || part < 0 || part > 255)) return false;
  const [a, b] = parts;
  return a === 0 || a === 10 || a === 127
    || (a === 100 && b >= 64 && b <= 127)
    || (a === 169 && b === 254)
    || (a === 172 && b >= 16 && b <= 31)
    || (a === 192 && (b === 168 || b === 0))
    || (a === 198 && (b === 18 || b === 19))
    || a >= 224;
}

function privateIPv6(host: string) {
  const value = host.toLowerCase();
  if (value === '::' || value === '::1' || value.startsWith('fe80:') || value.startsWith('fc') || value.startsWith('fd')) return true;
  if (value.startsWith('::ffff:')) {
    const ipv4 = value.slice(7);
    return isIP(ipv4) === 4 ? privateIPv4(ipv4) : true;
  }
  return false;
}

function isPrivateAddress(host: string) {
  const value = host.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (value === 'localhost' || value.endsWith('.localhost') || value.endsWith('.local') || value.endsWith('.internal')) return true;
  if (isIP(value) === 4) return privateIPv4(value);
  if (isIP(value) === 6) return privateIPv6(value);
  return false;
}

// Provider credentials are sent from the server, so only public HTTP(S)
// endpoints are accepted. Checking resolved addresses as well as literals
// prevents a hostname from pointing the request at local or private services.
export async function assertPublicAiEndpoint(baseUrl: string) {
  let url: URL;
  try { url = new URL(baseUrl); }
  catch { throw new Error('Enter a valid provider base URL.'); }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('Provider URL must use http or https.');
  if (url.username || url.password || url.search || url.hash) throw new Error('Provider URL cannot contain credentials, query parameters, or a fragment.');
  if (isPrivateAddress(url.hostname)) throw new Error('Use a public provider endpoint, not localhost or a private network address.');

  let addresses: { address: string }[];
  try { addresses = await lookup(url.hostname, { all: true, verbatim: true }); }
  catch { throw new Error('Could not resolve the provider hostname.'); }
  if (!addresses.length || addresses.some(item => isPrivateAddress(item.address))) {
    throw new Error('Provider hostname must resolve only to public network addresses.');
  }
}

export async function testAiConnection(config: StoredAiConfig) {
  const checked = storedAiProviderSchema.parse(config);
  await assertPublicAiEndpoint(checked.baseUrl);

  const headers: Record<string, string> = { Accept: 'application/json', 'User-Agent': 'Devzard/1.0' };
  if (checked.apiKey) headers.Authorization = `Bearer ${checked.apiKey}`;

  let response: Response;
  try {
    response = await fetch(`${checked.baseUrl}/models`, {
      headers,
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new Error(`Could not reach ${providerPreset(checked.provider).name}. Check the base URL and try again.`);
  }

  if (!response.ok) {
    if (response.status === 401) throw new Error('The provider rejected the API key. Check the key and try again.');
    if (response.status === 403) throw new Error('The provider denied access. Check the key permissions and try again.');
    if (response.status === 404) throw new Error('The provider does not expose /models at this base URL. Check that this is its API base URL.');
    if (response.status === 429) throw new Error('The provider rate limit was reached. Try again shortly.');
    throw new Error(`The provider returned HTTP ${response.status}. Check the base URL and try again.`);
  }

  let count: number | null = null;
  try {
    const body = await response.json() as { data?: unknown };
    if (Array.isArray(body.data)) count = body.data.length;
  } catch { /* A successful status is enough for compatible providers with a non-JSON models response. */ }

  return {
    ok: true,
    message: count === null
      ? 'Connection successful. The model can be left empty to use the provider default.'
      : `Connection successful. ${count} model${count === 1 ? '' : 's'} available. The model can be left empty to use the provider default.`,
  };
}
