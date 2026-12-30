import { endpoint } from '../../lib/http/endpoint.js';
import { idParams } from '../../lib/http/schemas.js';
import type { HabitsService } from './habits.service.js';
import {
  createHabitBody,
  habitDayBody,
  habitDayParams,
  habitDayResponse,
  habitMonthSchema,
  habitOrderBody,
  habitSchema,
  monthQuery,
  updateHabitBody,
} from './habits.schemas.js';

export function habitEndpoints(habits: HabitsService) {
  const tag = 'Habits';
  return [
    endpoint({
      method: 'put',
      path: '/habits/order',
      tag,
      summary: 'Set habit order',
      access: 'user',
      body: habitOrderBody,
      response: null,
      handler: async ({ auth, body }) => {
        await habits.reorder(auth.userId, body.ids);
        return undefined;
      },
    }),
    endpoint({
      method: 'get',
      path: '/habits',
      tag,
      summary: 'Habit month and statistics',
      access: 'user',
      query: monthQuery,
      response: habitMonthSchema,
      handler: ({ auth, query }) => habits.month(auth.userId, query.month),
    }),
    endpoint({
      method: 'post',
      path: '/habits',
      tag,
      summary: 'Create a habit',
      access: 'user',
      body: createHabitBody,
      response: habitSchema,
      status: 201,
      handler: ({ auth, body }) => habits.create(auth.userId, body),
    }),
    endpoint({
      method: 'patch',
      path: '/habits/:id',
      tag,
      summary: 'Update a habit',
      access: 'user',
      params: idParams,
      body: updateHabitBody,
      response: habitSchema,
      handler: ({ auth, params, body }) => habits.update(auth.userId, params.id, body),
    }),
    endpoint({
      method: 'put',
      path: '/habits/:id/days/:date',
      tag,
      summary: 'Set a habit check',
      access: 'user',
      params: habitDayParams,
      body: habitDayBody,
      response: habitDayResponse,
      handler: ({ auth, params, body }) =>
        habits.setDay(auth.userId, params.id, params.date, body.done),
    }),
    endpoint({
      method: 'delete',
      path: '/habits/:id',
      tag,
      summary: 'Delete a habit',
      access: 'user',
      params: idParams,
      response: null,
      handler: async ({ auth, params }) => {
        await habits.remove(auth.userId, params.id);
        return undefined;
      },
    }),
  ];
}
