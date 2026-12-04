import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Rules from .context that no runtime test can see: they hold for every file, so they are checked over the source.
const read = (dir: string) => readdirSync(dir).map(name => ({ name, text: readFileSync(join(dir, name), 'utf8') }));
const offending = (files: { name: string; text: string }[], pattern: RegExp) => files.flatMap(({ name, text }) =>
  text.split('\n').flatMap((line, i) => pattern.test(line) ? [`${name}:${i + 1}: ${line.trim().slice(0, 120)}`] : []));

test('every color comes from tokens.css, so dark mode reaches it', () => {
  const styles = read('src/styles').filter(file => file.name !== 'tokens.css');
  assert.deepEqual(offending(styles, /#[0-9a-fA-F]{3,8}\b/), []);
});

test('components read note ids through music.ts, never by splitting them', () => {
  const components = read('src/components').filter(file => /\.tsx?$/.test(file.name));
  assert.deepEqual(offending(components, /split\(\s*['"]:['"]\s*\)/), []);
});
