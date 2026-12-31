import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

// Run this before every upload. Keys belong in src/keys.local.js, which git ignores.
test('no key is written in a file that goes to GitHub', () => {
  assert.match(readFileSync(join(root, '.gitignore'), 'utf8'), /^keys\.local\.js$/m);
  let own = '';
  const files = readdirSync(root, { recursive: true }).map(String)
    .filter((file) => /\.(js|mjs|json|html|css|md|webmanifest)$/.test(file) && !/^(\.|node_modules|assets)/.test(file));
  for (const file of files) {
    const text = readFileSync(join(root, file), 'utf8');
    if (file.endsWith('keys.local.js')) own = text.match(/'([^']{10,})'/)?.[1] ?? '';
    else assert.doesNotMatch(text, /(KEY|TOKEN|SECRET)\w*\s*[=:]\s*['"][^'"]{8,}['"]/i, `${file} has a key in it`);
  }
  for (const file of files) {
    if (own && !file.endsWith('keys.local.js')) assert.ok(!readFileSync(join(root, file), 'utf8').includes(own), `${file} has your key in it`);
  }
});
