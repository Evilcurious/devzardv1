export const AI_PROVIDER_IDS = ['openai', 'openrouter', 'groq', 'together', 'custom'] as const;

export type AiProviderId = typeof AI_PROVIDER_IDS[number];

export interface AiProviderPreset {
  id: AiProviderId;
  name: string;
  baseUrl: string;
  keysUrl: string;
  description: string;
}

export const AI_PROVIDERS: AiProviderPreset[] = [
  {
    id: 'openai',
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    keysUrl: 'https://platform.openai.com/api-keys',
    description: 'OpenAI models through the official API.',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    keysUrl: 'https://openrouter.ai/keys',
    description: 'Multiple model providers through one OpenAI-compatible API.',
  },
  {
    id: 'groq',
    name: 'Groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    keysUrl: 'https://console.groq.com/keys',
    description: 'Fast inference through Groq’s OpenAI-compatible API.',
  },
  {
    id: 'together',
    name: 'Together AI',
    baseUrl: 'https://api.together.ai/v1',
    keysUrl: 'https://api.together.ai/settings/api-keys',
    description: 'Open-source and hosted models through Together AI.',
  },
  {
    id: 'custom',
    name: 'Custom provider',
    baseUrl: '',
    keysUrl: '',
    description: 'Any public OpenAI-compatible endpoint. Enter its API base URL below.',
  },
];

export function providerPreset(id: AiProviderId): AiProviderPreset {
  return AI_PROVIDERS.find(provider => provider.id === id) || AI_PROVIDERS[AI_PROVIDERS.length - 1];
}

export function isAiProviderId(value: string): value is AiProviderId {
  return (AI_PROVIDER_IDS as readonly string[]).includes(value);
}
