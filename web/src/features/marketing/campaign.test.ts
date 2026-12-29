import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '@/lib/api/client';
import { captureCampaign, countVisit, currentCampaign, resetCampaignMemory } from './campaign';

vi.mock('@/lib/api/client', () => ({ postPublicVisit: vi.fn(() => Promise.resolve({})) }));

beforeEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.mocked(api.postPublicVisit).mockClear();
  localStorage.clear();
  sessionStorage.clear();
  resetCampaignMemory();
});

describe('campaign tags', () => {
  it('remembers the tags after the visitor moves to a page without them', () => {
    captureCampaign('?utm_source=tiktok&utm_campaign=v1&utm_medium=&other=1');
    resetCampaignMemory();
    captureCampaign('');
    expect(currentCampaign()).toEqual({ utmSource: 'tiktok', utmCampaign: 'v1' });
  });

  it('lets the latest tagged link win', () => {
    captureCampaign('?utm_source=tiktok&utm_campaign=v1');
    captureCampaign('?utm_source=facebook');
    expect(currentCampaign()).toEqual({ utmSource: 'facebook' });
  });

  it('forgets the tags after 30 days', () => {
    captureCampaign('?utm_source=tiktok');
    resetCampaignMemory();
    vi.useFakeTimers({ now: Date.now() + 31 * 24 * 60 * 60 * 1000 });
    expect(currentCampaign()).toEqual({});
  });

  it('still works when the browser blocks storage', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    captureCampaign('?utm_source=instagram');
    expect(currentCampaign()).toEqual({ utmSource: 'instagram' });
  });

  it('ignores damaged saved data', () => {
    localStorage.setItem('naseh.campaign', '{broken');
    expect(currentCampaign()).toEqual({});
  });
});

describe('visit counter', () => {
  it('counts a tab once, with its campaign', async () => {
    captureCampaign('?utm_source=tiktok&utm_campaign=v1&utm_content=ad-2');
    await countVisit();
    await countVisit();
    resetCampaignMemory();
    await countVisit();
    expect(api.postPublicVisit).toHaveBeenCalledTimes(1);
    expect(api.postPublicVisit).toHaveBeenCalledWith({
      body: { utmSource: 'tiktok', utmCampaign: 'v1' },
    });
  });
});
