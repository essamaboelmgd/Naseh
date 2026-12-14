import { defineConfig } from '@hey-api/openapi-ts';

export default defineConfig({
  input: '../shared/openapi.json',
  output: { path: 'src/lib/api/generated', postProcess: [] },
  plugins: ['@hey-api/client-fetch', '@hey-api/typescript', '@hey-api/sdk'],
});
