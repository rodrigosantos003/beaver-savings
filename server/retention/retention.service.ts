import type { Types } from 'mongoose';
import 'server-only';

import { getDb } from '@/server/db/connection';
import { sendEmail } from '@/server/lib/email';

import { buildInactivityWarningEmail } from './inactivity.email';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Accounts with no activity for this long are deleted (stated in the Privacy Policy). */
export const INACTIVE_AFTER_DAYS = 730; // 24 months
/** Verified users are warned by email this long before deletion. */
export const WARNING_NOTICE_DAYS = 30;

/** Kept small so one run fits comfortably in a serverless invocation and email rate limits. */
const MAX_WARNINGS_PER_RUN = 20;
const MAX_DELETIONS_PER_RUN = 100;

/** Collections holding data linked to a user by `userId` (ObjectId). */
const USER_DATA_COLLECTIONS = [
  'sessions',
  'accounts',
  'passkeys',
  'dam_entries',
  'calculator_snapshots',
  'annual_plans',
];

type CandidateUser = {
  _id: Types.ObjectId;
  email: string;
  name?: string;
  emailVerified?: boolean;
  lastSeenAt: Date;
  inactivityWarningSentAt?: Date;
};

/**
 * Better Auth's database rate limiter keys rows by IP address and never deletes them, and
 * `lastRequest` is a millisecond number, so a TTL index can't expire them. Its longest window is
 * minutes, so anything older than this is no longer needed (stated in the Privacy Policy).
 */
const AUTH_RATE_LIMIT_MAX_AGE_MS = DAY_MS;

export type RetentionRunResult = {
  warned: number;
  warningFailures: number;
  deleted: number;
  rateLimitRowsPruned: number;
};

export async function run(now = new Date()): Promise<RetentionRunResult> {
  await ensureSessionUserIdIndex();

  const { warned, warningFailures } = await sendWarnings(now);
  const deleted = await deleteInactive(now);
  const rateLimitRowsPruned = await pruneAuthRateLimits(now);

  console.log(
    `Retention run: warned=${warned} failed=${warningFailures} deleted=${deleted} rateLimitRowsPruned=${rateLimitRowsPruned}`,
  );
  return { warned, warningFailures, deleted, rateLimitRowsPruned };
}

async function pruneAuthRateLimits(now: Date) {
  const { deletedCount } = await getDb()
    .collection('rateLimits')
    .deleteMany({ lastRequest: { $lt: now.getTime() - AUTH_RATE_LIMIT_MAX_AGE_MS } });
  return deletedCount;
}

const INDEX_OPTIONS_CONFLICT = 85;

/**
 * The session lookup in findInactiveSince matches on sessions.userId; without an index each
 * lookup is a collection scan. Better Auth creates this index too, but only best-effort on
 * startup, so it may be missing. The name matches Better Auth's so neither side conflicts; an
 * index on the same key under another name (e.g. a legacy `userId_1`) serves just as well.
 */
async function ensureSessionUserIdIndex() {
  try {
    await getDb()
      .collection('sessions')
      .createIndex({ userId: 1 }, { name: 'sessions_userId_idx' });
  } catch (error) {
    if ((error as { code?: unknown }).code !== INDEX_OPTIONS_CONFLICT) throw error;
  }
}

/**
 * Last activity = latest of: account creation, last sign-in / session refresh recorded on the
 * user (`lastActiveAt`), and the newest session still in the database.
 */
function findInactiveSince(cutoff: Date, extraMatch: object, limit: number) {
  return getDb()
    .collection('users')
    .aggregate<CandidateUser>([
      // lastSeenAt is a max over these fields, so it can only be before the cutoff when neither
      // is on or after it. Filtering here first keeps recently active users out of the session
      // lookup, which would otherwise run once for every user. `$not` keeps missing fields in,
      // as $max ignores them.
      {
        $match: {
          createdAt: { $not: { $gte: cutoff } },
          lastActiveAt: { $not: { $gte: cutoff } },
        },
      },
      {
        $lookup: {
          from: 'sessions',
          localField: '_id',
          foreignField: 'userId',
          pipeline: [{ $group: { _id: null, last: { $max: '$updatedAt' } } }],
          as: 'sessionActivity',
        },
      },
      {
        $addFields: {
          lastSeenAt: {
            $max: ['$createdAt', '$lastActiveAt', { $first: '$sessionActivity.last' }],
          },
        },
      },
      { $match: { lastSeenAt: { $lt: cutoff }, ...extraMatch } },
      {
        $project: {
          email: 1,
          name: 1,
          emailVerified: 1,
          lastSeenAt: 1,
          inactivityWarningSentAt: 1,
        },
      },
      { $limit: limit },
    ])
    .toArray();
}

async function sendWarnings(now: Date) {
  const warnCutoff = new Date(now.getTime() - (INACTIVE_AFTER_DAYS - WARNING_NOTICE_DAYS) * DAY_MS);

  const candidates = await findInactiveSince(
    warnCutoff,
    {
      emailVerified: true,
      // Not warned yet, or warned before their most recent activity (they came back, then left).
      $expr: {
        $or: [
          { $eq: [{ $ifNull: ['$inactivityWarningSentAt', null] }, null] },
          { $lt: ['$inactivityWarningSentAt', '$lastSeenAt'] },
        ],
      },
    },
    MAX_WARNINGS_PER_RUN,
  );

  let warned = 0;
  let warningFailures = 0;

  for (const user of candidates) {
    const deleteAfter = new Date(
      Math.max(
        user.lastSeenAt.getTime() + INACTIVE_AFTER_DAYS * DAY_MS,
        now.getTime() + WARNING_NOTICE_DAYS * DAY_MS,
      ),
    );

    try {
      const { subject, text, html } = buildInactivityWarningEmail({
        email: user.email,
        name: user.name,
        deleteAfter,
      });
      await sendEmail({ to: user.email, subject, text, html });
      await getDb()
        .collection('users')
        .updateOne({ _id: user._id }, { $set: { inactivityWarningSentAt: now } });
      warned++;
    } catch (error) {
      warningFailures++;
      console.error(
        `Inactivity warning failed for user ${String(user._id)}`,
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  return { warned, warningFailures };
}

async function deleteInactive(now: Date) {
  const deleteCutoff = new Date(now.getTime() - INACTIVE_AFTER_DAYS * DAY_MS);
  const noticeCutoff = new Date(now.getTime() - WARNING_NOTICE_DAYS * DAY_MS);

  const candidates = await findInactiveSince(
    deleteCutoff,
    {
      $or: [
        // Unverified addresses are never emailed, so they are removed without a warning.
        { emailVerified: { $ne: true } },
        // Verified users: only once a warning sent after their last activity is 30+ days old.
        {
          inactivityWarningSentAt: { $lte: noticeCutoff },
          $expr: { $gte: ['$inactivityWarningSentAt', '$lastSeenAt'] },
        },
      ],
    },
    MAX_DELETIONS_PER_RUN,
  );

  if (candidates.length === 0) return 0;

  const ids = candidates.map((user) => user._id);
  await Promise.all(
    USER_DATA_COLLECTIONS.map((name) =>
      getDb()
        .collection(name)
        .deleteMany({ userId: { $in: ids } }),
    ),
  );
  const { deletedCount } = await getDb()
    .collection('users')
    .deleteMany({ _id: { $in: ids } });

  return deletedCount;
}
