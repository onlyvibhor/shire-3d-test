import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// the city's models and textures keep their names, so their address carries a mark of what's in them
const art = createHash('sha1');
const dir = new URL('./public/assets/city/', import.meta.url);
for (const f of readdirSync(dir).sort()) art.update(f).update(readFileSync(new URL(f, dir)));

export default defineConfig({
  base: './',
  define: { __ART__: JSON.stringify(art.digest('hex').slice(0, 10)) },
  // Safari 15+ (iPhones a few iOS versions back), not just the newest browsers
  build: { chunkSizeWarningLimit: 900, target: ['es2022', 'safari15', 'chrome100', 'firefox100'] },
});
