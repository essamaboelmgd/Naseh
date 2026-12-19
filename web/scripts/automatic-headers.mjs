import { readFile, writeFile } from 'node:fs/promises';

// These required API headers are supplied by the fetch transport.
const path = new URL('../src/lib/api/generated/types.gen.ts', import.meta.url);
const source = await readFile(path, 'utf8');
const output = source.replace(/ {4}headers: \{[\s\S]*?\n {4}\};/g, (block) => {
  if (!block.includes("'Currency-Revision'") && !block.includes("'Idempotency-Key'")) return block;
  return block
    .replace('headers: {', 'headers?: {')
    .replace(/('(Currency-Revision|Idempotency-Key)'):/g, '$1?:');
});
await writeFile(path, output);
