import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { toCss, toDart } from './generate.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const tokens = JSON.parse(await readFile(resolve(here, 'tokens.json'), 'utf8'));

const outputs = [
  [resolve(root, 'web/src/styles/tokens.css'), toCss(tokens)],
  [resolve(root, 'mobile/lib/core/theme/tokens.g.dart'), toDart(tokens)],
];

for (const [path, content] of outputs) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content);
  console.log(`wrote ${path.slice(root.length + 1)}`);
}
