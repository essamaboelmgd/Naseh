import { dateKey } from '../../lib/period.js';
import type { Database } from '../../lib/prisma.js';

/** Tags are typed by whoever opens the link; past this many a day the rest share one row. */
const MAX_TAGS_PER_DAY = 300;
const OVERFLOW_TAG = 'other';

interface Channel {
  channel: 'web' | 'mobile';
  source: string | null;
  campaign: string | null;
  visits: number;
  joined: number;
}

export function createVisitsService(db: Database) {
  async function record(tags: {
    utmSource?: string | undefined;
    utmCampaign?: string | undefined;
  }) {
    const day = new Date(dateKey(new Date()));
    const source = tags.utmSource ?? '';
    const campaign = tags.utmCampaign ?? '';
    const { count } = await db.visitCount.updateMany({
      where: { day, source, campaign },
      data: { count: { increment: 1 } },
    });
    if (count) return;
    const full = (await db.visitCount.count({ where: { day } })) >= MAX_TAGS_PER_DAY;
    const key = full ? { day, source: OVERFLOW_TAG, campaign: '' } : { day, source, campaign };
    await db.$executeRaw`
      INSERT INTO "VisitCount" ("day", "source", "campaign", "count")
      VALUES (${key.day}::date, ${key.source}, ${key.campaign}, 1)
      ON CONFLICT ("day", "source", "campaign") DO UPDATE SET "count" = "VisitCount"."count" + 1
    `;
  }

  async function summary() {
    const [visits, joins] = await Promise.all([
      db.visitCount.groupBy({ by: ['source', 'campaign'], _sum: { count: true } }),
      db.waitlistEntry.groupBy({
        by: ['source', 'utmSource', 'utmCampaign'],
        _count: { _all: true },
      }),
    ]);
    const parts: Channel[] = [
      ...visits.map((row) => ({
        channel: 'web' as const,
        source: row.source || null,
        campaign: row.campaign || null,
        visits: row._sum.count ?? 0,
        joined: 0,
      })),
      ...joins.map((row) => ({
        channel: row.source === 'mobile' ? ('mobile' as const) : ('web' as const),
        source: row.utmSource,
        campaign: row.utmCampaign,
        visits: 0,
        joined: row._count._all,
      })),
    ];
    const merged = new Map<string, Channel>();
    for (const part of parts) {
      const key = JSON.stringify([part.channel, part.source, part.campaign]);
      const seen = merged.get(key);
      merged.set(key, {
        ...part,
        visits: part.visits + (seen?.visits ?? 0),
        joined: part.joined + (seen?.joined ?? 0),
      });
    }
    const sources = [...merged.values()].sort((a, b) => b.joined - a.joined || b.visits - a.visits);
    return {
      visits: sources.reduce((sum, row) => sum + row.visits, 0),
      joined: sources.reduce((sum, row) => sum + row.joined, 0),
      sources,
    };
  }

  return { record, summary };
}

export type VisitsService = ReturnType<typeof createVisitsService>;
