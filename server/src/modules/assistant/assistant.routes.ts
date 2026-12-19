import { endpoint } from '../../lib/http/endpoint.js';
import { idParams } from '../../lib/http/schemas.js';
import {
  actionSchema,
  askBody,
  askResult,
  contextSchema,
  historySchema,
} from './assistant.schemas.js';
import type { AssistantService } from './assistant.service.js';

export function assistantEndpoints(assistant: AssistantService) {
  return [
    endpoint({
      method: 'get',
      path: '/assistant/context',
      tag: 'Assistant',
      access: 'user',
      summary: 'Preview the financial aggregates shared with Ask Naseh',
      response: contextSchema,
      handler: ({ auth }) => assistant.context(auth.userId),
    }),
    endpoint({
      method: 'get',
      path: '/assistant/history',
      tag: 'Assistant',
      access: 'user',
      summary: 'Read recent opted-in conversation history',
      response: historySchema,
      handler: ({ auth }) => assistant.history(auth.userId),
    }),
    endpoint({
      method: 'delete',
      path: '/assistant/history',
      tag: 'Assistant',
      access: 'user',
      summary: 'Clear retained conversation text',
      response: null,
      handler: ({ auth }) => assistant.clearHistory(auth.userId),
    }),
    endpoint({
      method: 'post',
      path: '/assistant/ask',
      tag: 'Assistant',
      access: 'user',
      summary: 'Ask Naseh with explicit consent and optionally stage a transaction',
      body: askBody,
      response: askResult,
      handler: ({ auth, body }) => assistant.ask(auth.userId, body),
    }),
    endpoint({
      method: 'post',
      path: '/assistant/:id/confirm',
      tag: 'Assistant',
      access: 'user',
      summary: 'Confirm a staged transaction once',
      params: idParams,
      response: actionSchema,
      handler: ({ auth, params }) => assistant.confirm(auth.userId, params.id),
    }),
    endpoint({
      method: 'post',
      path: '/assistant/:id/undo',
      tag: 'Assistant',
      access: 'user',
      summary: 'Undo an unchanged confirmed transaction once',
      params: idParams,
      response: actionSchema,
      handler: ({ auth, params }) => assistant.undo(auth.userId, params.id),
    }),
  ];
}
