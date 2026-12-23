import { buildReceiptRequest, parseReceiptReading } from './gemini-media.js';
import type { ImageMime, ReceiptReading } from './media-reader.js';

export function createGroqVisionReader(key: string, model: string, send: typeof fetch = fetch) {
  return {
    async readReceipt(image: Buffer, mime: ImageMime): Promise<ReceiptReading> {
      const request = buildReceiptRequest(image, mime);
      const response = await send('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        redirect: 'error',
        signal: AbortSignal.timeout(28_000),
        body: JSON.stringify({
          model,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: `${request.systemInstruction.parts[0]?.text} Return JSON with merchant, date, total, currency, items, rawText, title, categoryKey, totalConfidence, dateConfidence, and merchantConfidence.` },
            { role: 'user', content: [
              { type: 'text', text: 'Read this receipt.' },
              { type: 'image_url', image_url: { url: `data:${mime};base64,${image.toString('base64')}` } },
            ] },
          ],
        }),
      });
      if (!response.ok) throw new Error(`Groq vision request failed with ${response.status}`);
      const payload = (await response.json()) as { choices?: { message?: { content?: string } }[] };
      const content = payload.choices?.[0]?.message?.content;
      if (!content) throw new Error('Groq vision response empty');
      return parseReceiptReading(content);
    },
  };
}
