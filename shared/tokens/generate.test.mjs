import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { toCss, toDart } from './generate.mjs';

const tokens = JSON.parse(await readFile(new URL('./tokens.json', import.meta.url), 'utf8'));

test('css exposes every color as a Tailwind theme variable', () => {
  const css = toCss(tokens);
  assert.match(css, /--color-brand-500: #0BA566;/);
  assert.match(css, /--color-bg-canvas: #F3F5F4;/);
  assert.match(css, /--text-number-xl: 44px;/);
});

test('dart exposes colors, radii and text styles', () => {
  const dart = toDart(tokens);
  assert.match(dart, /static const brand500 = Color\(0xFF0BA566\);/);
  assert.match(dart, /static const double pill = 999;/);
  assert.match(
    dart,
    /static const h1 = TextStyle\(fontFamily: NasehFonts.ui, fontSize: 28, fontWeight: FontWeight.w700, height: 1.3\);/,
  );
});
