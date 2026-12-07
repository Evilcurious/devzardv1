/**
 * Runs the built API locally (`npm start`). On Vercel `api/index.js` is
 * invoked directly instead.
 */
import { existsSync, readFileSync } from 'node:fs';
import { createApp } from './app';
import { bootstrapAdmin } from './bootstrap';
import { assertProductionConfig } from './env';
import { sessionSecret } from './secret';
import { getStorage } from './storage/index';

// Minimal .env loader (no dependency): only fills variables that are unset.
const envFile = new URL('../.env', import.meta.url);
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split('\n')) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (!match || process.env[match[1]]) continue;
    process.env[match[1]] = match[2].replace(/^["']|["']$/g, '');
  }
}

const port = Number(process.env.PORT || 4173);

assertProductionConfig();
await getStorage().init();
await bootstrapAdmin();
await sessionSecret();

const app = createApp({ serveStatic: true });
app.listen(port, () => {
  console.log(`Devzard listening on http://localhost:${port}`);
});
