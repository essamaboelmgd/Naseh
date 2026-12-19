import { afterEach, describe, expect, it, vi } from 'vitest';
import { organizerApi, type OrganizerInput } from './organizer-api';

afterEach(() => vi.unstubAllGlobals());

describe('organizer API', () => {
  it('uses the task endpoints and sends only the requested changes', async () => {
    const body: OrganizerInput = {
      title: 'مهمة',
      kind: 'TASK',
      dueAt: null,
      priority: 'NORMAL',
      amount: null,
      currency: null,
    };
    const item = { ...body, id: 'task-id', completed: false, reserved: false, remindAt: null };
    const requests: Request[] = [];
    vi.stubGlobal('fetch', (request: Request) => {
      requests.push(request);
      if (request.method === 'DELETE') return Promise.resolve(new Response(null, { status: 204 }));
      const data = request.method === 'GET' ? { items: [item] } : item;
      return Promise.resolve(
        Response.json(data, { status: request.method === 'POST' ? 201 : 200 }),
      );
    });

    expect(await organizerApi.list()).toEqual({ items: [item] });
    expect(await organizerApi.create(body)).toEqual(item);
    await organizerApi.update(item.id, { completed: true });
    await organizerApi.reserve(item.id, true);
    await organizerApi.reminder(item.id, '2027-01-15T10:00:00Z');
    await organizerApi.reminder(item.id, null);
    await organizerApi.remove(item.id);
    expect(requests.map((request) => [request.method, new URL(request.url).pathname])).toEqual([
      ['GET', '/v1/tasks'],
      ['POST', '/v1/tasks'],
      ['PATCH', '/v1/tasks/task-id'],
      ['POST', '/v1/tasks/task-id/reserve'],
      ['POST', '/v1/tasks/task-id/reminder'],
      ['POST', '/v1/tasks/task-id/reminder'],
      ['DELETE', '/v1/tasks/task-id'],
    ]);
    expect(await requests[1]?.json()).toEqual(body);
    expect(await requests[2]?.json()).toEqual({ completed: true });
    expect(await requests[3]?.json()).toEqual({ reserved: true });
    expect(await requests[4]?.json()).toEqual({ remindAt: '2027-01-15T10:00:00Z' });
    expect(await requests[5]?.json()).toEqual({ remindAt: null });
  });
});
