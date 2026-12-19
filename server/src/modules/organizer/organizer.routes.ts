import { endpoint } from '../../lib/http/endpoint.js';
import { idParams } from '../../lib/http/schemas.js';
import {
  createTaskBody,
  taskListResponse,
  taskSchema,
  updateTaskBody,
  reserveTaskBody,
  taskReminderBody,
} from './organizer.schemas.js';
import type { OrganizerService } from './organizer.service.js';

export function organizerEndpoints(organizer: OrganizerService) {
  const tag = 'Tasks';
  return [
    endpoint({
      method: 'post',
      path: '/tasks/:id/reserve',
      tag,
      summary: 'Earmark or release an appointment amount',
      access: 'user',
      params: idParams,
      body: reserveTaskBody,
      response: taskSchema,
      handler: ({ auth, params, body }) => organizer.reserve(auth.userId, params.id, body.reserved),
    }),
    endpoint({
      method: 'post',
      path: '/tasks/:id/reminder',
      tag,
      summary: 'Set or clear an appointment reminder',
      access: 'user',
      params: idParams,
      body: taskReminderBody,
      response: taskSchema,
      handler: ({ auth, params, body }) =>
        organizer.reminder(auth.userId, params.id, body.remindAt),
    }),
    endpoint({
      method: 'get',
      path: '/tasks',
      tag,
      summary: 'List tasks and appointments',
      access: 'user',
      response: taskListResponse,
      handler: ({ auth }) => organizer.list(auth.userId),
    }),
    endpoint({
      method: 'post',
      path: '/tasks',
      tag,
      summary: 'Create a task or appointment',
      access: 'user',
      body: createTaskBody,
      response: taskSchema,
      status: 201,
      handler: ({ auth, body }) => organizer.create(auth.userId, body),
    }),
    endpoint({
      method: 'patch',
      path: '/tasks/:id',
      tag,
      summary: 'Update a task or appointment',
      access: 'user',
      params: idParams,
      body: updateTaskBody,
      response: taskSchema,
      handler: ({ auth, params, body }) => organizer.update(auth.userId, params.id, body),
    }),
    endpoint({
      method: 'delete',
      path: '/tasks/:id',
      tag,
      summary: 'Delete a task or appointment',
      access: 'user',
      params: idParams,
      response: null,
      handler: async ({ auth, params }) => {
        await organizer.remove(auth.userId, params.id);
        return undefined;
      },
    }),
  ];
}
