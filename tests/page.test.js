import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Browsers silently repair a missing </div>, which once hid the riding bar inside a closed menu.
test('every tag in the page is closed, and the main parts sit directly in the body', () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const single = new Set(['meta', 'link', 'input', 'img', 'br', 'hr']);
  const open = [];
  const parents = {};
  for (const [, close, tag, rest] of page.matchAll(/<(\/?)([a-z][\w-]*)((?:"[^"]*"|[^>"])*)>/gi)) {
    if (close) assert.equal(open.pop(), tag, `</${tag}> closes the wrong tag`);
    else {
      const id = rest.match(/\bid="([^"]+)"/)?.[1];
      if (id) parents[id] = open.at(-1);
      if (!single.has(tag) && !rest.endsWith('/')) open.push(tag);
    }
  }
  assert.deepEqual(open, []);
  for (const id of ['map', 'panel', 'tools', 'map-picker', 'sign', 'trip']) assert.equal(parents[id], 'body', id);
});
