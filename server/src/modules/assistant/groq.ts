import { AppError } from '../../lib/errors.js';
import { instructions, replyJsonSchema, type AssistantProvider } from './gemini.js';

export function createGroqProvider(
  key?: string,
  model = 'openai/gpt-oss-120b',
  send: typeof fetch = fetch,
): AssistantProvider {
  return {
    enabled: Boolean(key),
    async ask(request) {
      if (!key) throw new AppError('PROVIDER_DISABLED', 'Ask Naseh is unavailable');
      const response = await send('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        redirect: 'error',
        signal: AbortSignal.timeout(20_000),
        body: JSON.stringify({
          model,
          response_format: {
            type: 'json_schema',
            json_schema: { name: 'naseh_reply', strict: true, schema: replyJsonSchema },
          },
          messages: [
            {
              role: 'system',
              content: `${instructions} Return transaction: null unless the user asked to record an expense or income.`,
            },
            { role: 'user', content: JSON.stringify(request) },
          ],
        }),
      });
      if (!response.ok) throw new Error(`Groq request failed with ${response.status}`);
      const payload = (await response.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      const content = payload.choices?.[0]?.message?.content;
      if (!content || content.length > 12000) throw new Error('Groq response invalid');
      return JSON.parse(content) as unknown;
    },
  };
}
