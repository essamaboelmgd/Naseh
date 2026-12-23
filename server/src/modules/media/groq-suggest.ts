import { buildSuggestRequest, parseTranscription } from './gemini-media.js';
import type { Transcription } from './media-reader.js';

const TIMEOUT_MS = 20_000;

function userText(request: ReturnType<typeof buildSuggestRequest>): string {
  const part = request.contents[0]?.parts[0];
  return part && 'text' in part ? part.text : '';
}

export interface TextSuggester {
  suggestFromText(transcript: string): Promise<Transcription['suggestion']>;
}

/**
 * Turns a transcript into a suggested transaction with a Groq chat model, using the same
 * prompt and parser as Gemini, so voice still suggests an amount when Gemini is off.
 */
export function createGroqSuggester(
  key: string,
  model: string,
  send: typeof fetch = fetch,
): TextSuggester {
  return {
    async suggestFromText(transcript) {
      const request = buildSuggestRequest(transcript);
      const response = await send('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        redirect: 'error',
        signal: AbortSignal.timeout(TIMEOUT_MS),
        body: JSON.stringify({
          model,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content: `${request.systemInstruction.parts[0]?.text ?? ''} Return a JSON object with transcript, language, type, amount, currency, title, date, categoryKey and confidence.`,
            },
            { role: 'user', content: userText(request) },
          ],
        }),
      });
      if (!response.ok) throw new Error(`Groq suggestion failed with ${response.status}`);
      const payload = (await response.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      const content = payload.choices?.[0]?.message?.content;
      if (!content) throw new Error('Groq suggestion empty');
      return parseTranscription(content).suggestion;
    },
  };
}
