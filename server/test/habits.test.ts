import { describe, expect, it } from 'vitest';
import { dateKey, startOfToday } from '../src/lib/period.js';
import { useTestApp } from './harness.js';

const { http, signIn } = useTestApp();
const LAST_YEAR = Number(dateKey(startOfToday()).slice(0, 4)) - 1;

describe('habits', () => {
  it('creates, checks idempotently, lists, reorders and deletes habits', async () => {
    const { bearer } = await signIn();
    const request = (path: string) => http.get(path).set('Authorization', bearer);
    const today = dateKey(startOfToday());
    const first = await http
      .post('/v1/habits')
      .set('Authorization', bearer)
      .send({ title: 'Read' })
      .expect(201);
    const second = await http
      .post('/v1/habits')
      .set('Authorization', bearer)
      .send({ title: 'Walk', weekdays: [0] })
      .expect(201);
    const id = first.body.id as string;
    await http
      .put(`/v1/habits/${id}/days/${today}`)
      .set('Authorization', bearer)
      .send({ done: true })
      .expect(200);
    await http
      .put(`/v1/habits/${id}/days/${today}`)
      .set('Authorization', bearer)
      .send({ done: true })
      .expect(200);
    const month = await request(`/v1/habits?month=${today.slice(0, 7)}`).expect(200);
    expect(month.body.todaySummary.done).toBe(1);
    expect(month.body.habits[0].checkedDays).toEqual([today]);
    expect(month.body.days).toHaveLength(
      new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0).getDate(),
    );
    await http
      .put('/v1/habits/order')
      .set('Authorization', bearer)
      .send({ ids: [second.body.id, id] })
      .expect(204);
    expect((await request('/v1/habits').expect(200)).body.habits[0].id).toBe(second.body.id);
    await http.delete(`/v1/habits/${id}`).set('Authorization', bearer).expect(204);
    expect((await request('/v1/habits').expect(200)).body.habits).toHaveLength(1);
  });

  it('validates dates and ownership, and retains checks after a start edit', async () => {
    const first = await signIn();
    const other = await signIn('01100000089');
    const today = dateKey(startOfToday());
    const habit = await http
      .post('/v1/habits')
      .set('Authorization', first.bearer)
      .send({ title: 'Study', startsOn: `${LAST_YEAR}-01-01` })
      .expect(201);
    const id = habit.body.id as string;
    await http
      .patch(`/v1/habits/${id}`)
      .set('Authorization', other.bearer)
      .send({ title: 'No' })
      .expect(404);
    await http
      .put(`/v1/habits/${id}/days/${today}`)
      .set('Authorization', other.bearer)
      .send({ done: true })
      .expect(404);
    await http
      .put(`/v1/habits/${id}/days/2099-01-01`)
      .set('Authorization', first.bearer)
      .send({ done: true })
      .expect(400);
    await http
      .put(`/v1/habits/${id}/days/${LAST_YEAR - 1}-12-31`)
      .set('Authorization', first.bearer)
      .send({ done: true })
      .expect(400);
    await http
      .put(`/v1/habits/${id}/days/${LAST_YEAR}-01-01`)
      .set('Authorization', first.bearer)
      .send({ done: true })
      .expect(200);
    await http
      .patch(`/v1/habits/${id}`)
      .set('Authorization', first.bearer)
      .send({ startsOn: today })
      .expect(200);
    const result = await http
      .get(`/v1/habits?month=${LAST_YEAR}-01`)
      .set('Authorization', first.bearer)
      .expect(200);
    expect(result.body.habits[0].checkedDays).toEqual([`${LAST_YEAR}-01-01`]);
    expect(result.body.habits[0].done).toBe(0);
  });

  it('enforces the limit and exact order membership', async () => {
    const { bearer } = await signIn();
    const create = () =>
      http.post('/v1/habits').set('Authorization', bearer).send({ title: 'Habit' });
    const first = await create().expect(201);
    await http
      .put('/v1/habits/order')
      .set('Authorization', bearer)
      .send({ ids: [first.body.id, first.body.id] })
      .expect(400);
    for (let index = 1; index < 50; index++) await create().expect(201);
    await create().expect(409);
  });

  it('counts an unscheduled check, the previous whole month and February', async () => {
    const { bearer } = await signIn();
    const checked = `${LAST_YEAR}-02-02`;
    const otherWeekday = (new Date(checked).getUTCDay() + 1) % 7;
    const habit = await http
      .post('/v1/habits')
      .set('Authorization', bearer)
      .send({ title: 'Water', weekdays: [otherWeekday], startsOn: `${LAST_YEAR}-02-01` })
      .expect(201);
    await http
      .put(`/v1/habits/${habit.body.id}/days/${checked}`)
      .set('Authorization', bearer)
      .send({ done: true })
      .expect(200);
    const february = await http
      .get(`/v1/habits?month=${LAST_YEAR}-02`)
      .set('Authorization', bearer)
      .expect(200);
    expect(february.body.days).toHaveLength(new Date(LAST_YEAR, 2, 0).getDate());
    expect(february.body.days[1]).toMatchObject({ date: checked, due: 1, done: 1, percent: 100 });
    expect(february.body.habits[0].checkedDays).toEqual([checked]);
    const march = await http
      .get(`/v1/habits?month=${LAST_YEAR}-03`)
      .set('Authorization', bearer)
      .expect(200);
    expect(march.body.summary.previousPercent).toBe(february.body.summary.percent);
  });

  it('refuses a start older than two years and sorts the weekdays it is given', async () => {
    const { bearer } = await signIn();
    const create = (body: object) =>
      http
        .post('/v1/habits')
        .set('Authorization', bearer)
        .send({ title: 'Read', ...body });
    const refused = await create({ startsOn: '0001-01-01' }).expect(400);
    expect(refused.body.error.details).toMatchObject({ field: 'startsOn' });
    await create({ weekdays: [1, 1] }).expect(400);
    const habit = await create({ weekdays: [6, 0, 3] }).expect(201);
    expect(habit.body.weekdays).toEqual([0, 3, 6]);
  });
});
