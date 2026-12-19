import { endpoint } from '../../lib/http/endpoint.js';
import { idParams } from '../../lib/http/schemas.js';
import { settlePersonBody, settleResponse } from '../debts/debts.schemas.js';
import type { DebtService } from '../debts/debts.service.js';
import {
  createPersonBody,
  listPeopleQuery,
  mergePersonBody,
  personListResponse,
  personSchema,
  statementQuery,
  statementSchema,
  updatePersonBody,
} from './people.schemas.js';
import type { PeopleService } from './people.service.js';

const tag = 'People';

export function peopleEndpoints(people: PeopleService, debts: DebtService) {
  return [
    endpoint({
      method: 'get',
      path: '/people',
      tag,
      summary: 'People with what they owe and what is owed to them',
      access: 'user',
      query: listPeopleQuery,
      response: personListResponse,
      handler: ({ auth, query }) => people.list(auth.userId, query),
    }),
    endpoint({
      method: 'post',
      path: '/people',
      tag,
      summary: 'Add a person',
      access: 'user',
      body: createPersonBody,
      response: personSchema,
      status: 201,
      handler: ({ auth, body }) => people.create(auth.userId, body),
    }),
    endpoint({
      method: 'get',
      path: '/people/:id',
      tag,
      summary: 'One person',
      access: 'user',
      params: idParams,
      response: personSchema,
      handler: ({ auth, params }) => people.get(auth.userId, params.id),
    }),
    endpoint({
      method: 'patch',
      path: '/people/:id',
      tag,
      summary: 'Change a person, replace their aliases or archive them',
      access: 'user',
      params: idParams,
      body: updatePersonBody,
      response: personSchema,
      handler: ({ auth, params, body }) => people.update(auth.userId, params.id, body),
    }),
    endpoint({
      method: 'delete',
      path: '/people/:id',
      tag,
      summary: 'Delete a person who has no debts',
      access: 'user',
      params: idParams,
      response: null,
      handler: async ({ auth, params }) => {
        await people.remove(auth.userId, params.id);
        return undefined;
      },
    }),
    endpoint({
      method: 'post',
      path: '/people/:id/merge',
      tag,
      summary: 'Move debts, split shares and aliases into another person and delete this one',
      access: 'user',
      params: idParams,
      body: mergePersonBody,
      response: personSchema,
      handler: ({ auth, params, body }) => people.merge(auth.userId, params.id, body.intoId),
    }),
    endpoint({
      method: 'get',
      path: '/people/:id/statement',
      tag,
      summary: 'Every debt and payment with this person, with a running balance per currency',
      access: 'user',
      params: idParams,
      query: statementQuery,
      response: statementSchema,
      handler: ({ auth, params, query }) => people.statement(auth.userId, params.id, query),
    }),
    endpoint({
      method: 'post',
      path: '/people/:id/settle',
      financialMutation: true,
      tag,
      summary: 'Pay every open debt in one direction with this person, oldest first',
      access: 'user',
      params: idParams,
      body: settlePersonBody,
      response: settleResponse,
      handler: ({ auth, params, body }) =>
        debts.settlePerson(auth.userId, params.id, body.direction, body.accountId),
    }),
  ];
}
