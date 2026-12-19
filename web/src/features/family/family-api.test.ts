import { afterEach, describe, expect, it, vi } from 'vitest';
import { familyApi } from './family-api';

afterEach(() => vi.unstubAllGlobals());

describe('family API', () => {
  it('uses the family endpoints and keeps sharing explicit', async () => {
    const requests: Request[] = [];
    vi.stubGlobal('fetch', (request: Request) => {
      requests.push(request);
      if (request.method === 'DELETE') return Promise.resolve(new Response(null, { status: 204 }));
      return Promise.resolve(Response.json({ family: null }));
    });
    await familyApi.get();
    await familyApi.act({ type: 'create', body: { name: 'عيلة', budget: 10000, currency: 'EGP' } });
    await familyApi.act({ type: 'edit', body: { budget: 12000 } });
    await familyApi.invite();
    await familyApi.act({ type: 'join', code: 'a'.repeat(64) });
    await familyApi.act({ type: 'sharing', shareSpending: true });
    await familyApi.act({ type: 'removeMember', id: 'member' });
    await familyApi.act({ type: 'leave' });
    await familyApi.act({ type: 'delete' });
    expect(requests.map((request) => [request.method, new URL(request.url).pathname])).toEqual([
      ['GET', '/v1/family'],
      ['POST', '/v1/family'],
      ['PATCH', '/v1/family'],
      ['POST', '/v1/family/invite'],
      ['POST', '/v1/family/join'],
      ['PATCH', '/v1/family/sharing'],
      ['DELETE', '/v1/family/members/member'],
      ['DELETE', '/v1/family/membership'],
      ['DELETE', '/v1/family'],
    ]);
    expect(await requests[1]?.json()).toEqual({ name: 'عيلة', budget: 10000, currency: 'EGP' });
    expect(await requests[5]?.json()).toEqual({ shareSpending: true });
  });
});
