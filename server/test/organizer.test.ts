import { describe, expect, it } from 'vitest';
import { useTestApp } from './harness.js';

const { http, signIn } = useTestApp();

describe('tasks and appointments', () => {
  it('creates, completes and deletes a task', async () => {
    const { bearer } = await signIn();
    const auth = (request: ReturnType<typeof http.get>) => request.set('Authorization', bearer);
    const created = await auth(http.post('/v1/tasks'))
      .send({ title: 'مراجعة المصاريف' })
      .expect(201);
    expect(created.body).toMatchObject({
      title: 'مراجعة المصاريف',
      kind: 'TASK',
      priority: 'NORMAL',
      completed: false,
      dueAt: null,
      amount: null,
      currency: null,
    });
    const id = created.body.id as string;
    await auth(http.patch(`/v1/tasks/${id}`))
      .send({ completed: true })
      .expect(200)
      .then(({ body }) => {
        expect(body.completed).toBe(true);
      });
    await auth(http.get('/v1/tasks'))
      .expect(200)
      .then(({ body }) => {
        expect(body.items).toHaveLength(1);
      });
    await auth(http.delete(`/v1/tasks/${id}`)).expect(204);
    await auth(http.get('/v1/tasks'))
      .expect(200)
      .then(({ body }) => {
        expect(body.items).toHaveLength(0);
      });
  });

  it('validates appointments and paired money fields on create and update', async () => {
    const { bearer } = await signIn();
    const post = () => http.post('/v1/tasks').set('Authorization', bearer);
    await post().send({ title: 'موعد', kind: 'APPOINTMENT' }).expect(400);
    await post().send({ title: 'موعد', amount: 100 }).expect(400);
    await post().send({ title: 'موعد', amount: 1.5, currency: 'EGP' }).expect(400);
    await post().send({ title: 'موعد', amount: -1, currency: 'EGP' }).expect(400);
    const { body } = await post()
      .send({
        title: 'موعد البنك',
        kind: 'APPOINTMENT',
        dueAt: '2027-01-15T10:00:00+02:00',
        priority: 'IMPORTANT',
        amount: 12345,
        currency: 'EGP',
      })
      .expect(201);
    expect(body).toMatchObject({
      dueAt: '2027-01-15T08:00:00.000Z',
      amount: 12345,
      currency: 'EGP',
    });
    const patch = () => http.patch(`/v1/tasks/${body.id}`).set('Authorization', bearer);
    await patch().send({ dueAt: null }).expect(400);
    await patch().send({ currency: null }).expect(400);
    await patch().send({ kind: 'TASK', dueAt: null, amount: null, currency: null }).expect(200);
  });

  it('keeps records private and requires authentication', async () => {
    const first = await signIn();
    const second = await signIn('01100000089');
    await http.get('/v1/tasks').expect(401);
    const { body } = await http
      .post('/v1/tasks')
      .set('Authorization', first.bearer)
      .send({ title: 'خاص' })
      .expect(201);
    await http
      .get('/v1/tasks')
      .set('Authorization', second.bearer)
      .expect(200)
      .then((response) => {
        expect(response.body.items).toHaveLength(0);
      });
    await http
      .patch(`/v1/tasks/${body.id}`)
      .set('Authorization', second.bearer)
      .send({ title: 'تعديل' })
      .expect(404);
    await http.delete(`/v1/tasks/${body.id}`).set('Authorization', second.bearer).expect(404);
  });
});
