import { AppError } from '../../lib/errors.js';
import type { Logger } from '../../lib/logger.js';
import { createGeminiProvider, type AssistantProvider } from './gemini.js';
import { createGroqProvider } from './groq.js';

export function providerOrder(value: string): ('groq' | 'gemini')[] {
  const names = value.split(',').map((name) => name.trim().toLowerCase());
  return [
    ...new Set(
      names.filter((name): name is 'groq' | 'gemini' => name === 'groq' || name === 'gemini'),
    ),
  ];
}

type Named = AssistantProvider & { name: string };

/** A request that never reached the provider costs nothing, so it is tried once more. */
const CONNECT_ATTEMPTS = 2;
const neverConnected = (error: unknown) =>
  error instanceof TypeError && error.message === 'fetch failed';

export function chainAssistantProviders(providers: Named[], logger?: Logger): AssistantProvider {
  const available = providers.filter((provider) => provider.enabled);
  return {
    enabled: available.length > 0,
    async ask(request) {
      for (const provider of available) {
        for (let attempt = 1; attempt <= CONNECT_ATTEMPTS; attempt += 1) {
          try {
            return await provider.ask(request);
          } catch (error) {
            // Log only the provider and the error text: never the user's request.
            logger?.warn(
              {
                provider: provider.name,
                attempt,
                err: error instanceof Error ? error.message.slice(0, 300) : 'unknown',
              },
              'Ask Naseh provider failed',
            );
            if (!neverConnected(error)) break;
          }
        }
      }
      throw new AppError('PROVIDER_DISABLED', 'Ask Naseh is unavailable');
    },
  };
}

export function createAssistantProviderChain(config: {
  order: string;
  groqKey?: string;
  groqModel?: string;
  geminiKey?: string;
  geminiModel?: string;
  send?: typeof fetch;
  logger?: Logger;
}): AssistantProvider {
  const providers = {
    groq: createGroqProvider(config.groqKey, config.groqModel, config.send),
    gemini: createGeminiProvider(config.geminiKey, config.geminiModel, config.send),
  };
  return chainAssistantProviders(
    providerOrder(config.order).map((name) => ({ ...providers[name], name })),
    config.logger,
  );
}
