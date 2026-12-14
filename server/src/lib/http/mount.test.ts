import { describe, expect, it } from 'vitest';
import { operationId } from './mount.js';

describe('operationId', () => {
  it.each([
    ['get', '/v1/me', 'getMe'],
    ['post', '/v1/auth/otp/request', 'postAuthOtpRequest'],
    ['post', '/v1/auth/logout-all', 'postAuthLogoutAll'],
    ['get', '/v1/admin/users/:id', 'getAdminUsersById'],
    ['patch', '/v1/admin/plans/:code', 'patchAdminPlansByCode'],
  ])('%s %s -> %s', (method, path, expected) => {
    expect(operationId(method, path)).toBe(expected);
  });
});
