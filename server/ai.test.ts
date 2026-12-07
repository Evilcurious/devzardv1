import assert from 'node:assert/strict';
import test from 'node:test';
import { assertPublicAiEndpoint, publicAiConfig, resolveAiConfig, type StoredAiConfig } from './ai.ts';

const saved: StoredAiConfig = {
  provider: 'custom',
  baseUrl: 'https://api.example.com/v1',
  model: '',
  apiKey: 'secret-key',
};

test('a blank model is valid and the base URL is normalized', () => {
  const config = resolveAiConfig({ provider: 'custom', baseUrl: 'https://api.example.com/v1/', model: '' }, null);
  assert.equal(config.baseUrl, 'https://api.example.com/v1');
  assert.equal(config.model, '');
});

test('the public config exposes key presence but never the key', () => {
  const config = publicAiConfig(saved);
  assert.deepEqual(config, { provider: 'custom', baseUrl: saved.baseUrl, model: '', hasApiKey: true });
  assert.equal('apiKey' in config, false);
});

test('an omitted key is preserved for the same provider and endpoint', () => {
  const config = resolveAiConfig({ provider: 'custom', baseUrl: 'https://api.example.com/v1/', model: 'model-a' }, saved);
  assert.equal(config.apiKey, 'secret-key');
  assert.equal(config.model, 'model-a');
});

test('an omitted key is not copied to a different endpoint', () => {
  const config = resolveAiConfig({ provider: 'custom', baseUrl: 'https://other.example.com/v1', model: '' }, saved);
  assert.equal(config.apiKey, '');
});

test('an explicit empty key clears the stored secret', () => {
  const config = resolveAiConfig({ provider: 'custom', baseUrl: saved.baseUrl, model: '', apiKey: '' }, saved);
  assert.equal(config.apiKey, '');
  assert.equal(publicAiConfig(config).hasApiKey, false);
});

test('local and private provider endpoints are rejected', async () => {
  for (const baseUrl of ['http://localhost:11434/v1', 'http://127.0.0.1/v1', 'http://10.0.0.2/v1', 'http://[::1]/v1']) {
    await assert.rejects(() => assertPublicAiEndpoint(baseUrl), /public provider endpoint/);
  }
});

test('a base URL is required', () => {
  assert.throws(() => resolveAiConfig({ provider: 'custom', baseUrl: '', model: '' }, null));
});
