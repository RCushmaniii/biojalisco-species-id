/**
 * Rate limiter backed by the app's own Postgres database (Neon).
 *
 * Counters live in the `rate_limits` table (lib/db/schema.ts), so a limit
 * holds across every serverless instance and survives deploys. When
 * DATABASE_URL is not set (local development, CI) it falls back to a
 * per-instance in-memory limiter so the app never breaks.
 *
 * Until 2026-12-18 the counters lived in Upstash Redis. Upstash hibernates a
 * database that sees no request for 60 days, and this app is quiet enough for
 * that to happen: production ran on the in-memory fallback from 2026-12-07
 * until someone looked. Rather than keep a second vendor awake with a
 * scheduled ping, the counters moved into the database the app already
 * cannot run without (Robert, 2026-12-18). Do not move them back without
 * reading that history.
 */

import { createHmac } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "./db";
import { PIPELINE } from "./pipeline-config";
import { reportUpstreamFailure } from "./report";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetMs: number;
}

// ── Postgres (shared across instances) ───────────────────────────────

const hasDatabase = () => Boolean(process.env.DATABASE_URL);

/**
 * What is stored in place of the caller's key. Callers pass keys such as
 * "identify:<member id>" and "image:<ip address>". The readable part before
 * the colon is kept, so the table can be read by a person; the identifying
 * part is replaced by a keyed one-way hash, so the database never holds a
 * member id or an IP address for this purpose. The window length is part of
 * the hash because the same key with a different window is a different
 * counter.
 *
 * Keyed (an HMAC), not a bare SHA-256: there are only 2^32 IPv4 addresses, so
 * anyone holding a copy of the table could hash them all and match the rows
 * in seconds. The key is the connection string, which the server already
 * holds and which is never written to the table. Changing the database
 * password therefore restarts every counter, which costs one window at most.
 * Found by the independent audit of 2026-12-18.
 */
function storedKey(key: string, windowMs: number): string {
  const colon = key.indexOf(":");
  const scope = colon > 0 ? key.slice(0, colon) : "key";
  const digest = createHmac("sha256", process.env.DATABASE_URL ?? "")
    .update(`${windowMs}|${key}`)
    .digest("hex")
    .slice(0, 40);
  return `${scope}:${digest}`;
}

/**
 * Rejects if the database has not answered in time, so a slow store cannot
 * stall a request.
 *
 * `query` must be turned into a real promise exactly once. A Drizzle query is
 * a lazy thenable: it runs the statement every time `.then()` is called on it,
 * so touching it twice (once for `.catch`, once for the race) sent every
 * counter update to the database twice. Caught by the limiter check against
 * the real database on 2026-12-18, before this shipped.
 */
async function withTimeout<T>(query: PromiseLike<T>, ms: number): Promise<T> {
  const work = Promise.resolve(query);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`no answer after ${ms} ms`)), ms);
  });
  // If the timeout wins, the query is still in flight; its eventual failure
  // must not surface as an unhandled rejection.
  work.catch(() => {});
  try {
    return await Promise.race([work, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

interface CounterRow extends Record<string, unknown> {
  count: number | null;
  weighted: number | string;
  progress: number | string;
}

/**
 * One statement, one round trip, and atomic for a given key.
 *
 * Sliding window, the same approximation Upstash used: the request counts
 * against the hits in the current window plus the hits in the previous window
 * weighted by how much of that window still overlaps the last `windowMs`.
 *
 *   clock  the database's clock, so every instance agrees on the window
 *   swept  deletes counters that have expired. SKIP LOCKED and a LIMIT keep it
 *          from ever waiting on, or deadlocking with, another request
 *   prev   the previous window's hits, weighted
 *   hit    adds one to the current window, but only while the total is under
 *          the limit. A refused request is not counted, so hammering a closed
 *          door does not keep it closed for longer
 *
 * `count` comes back null when the request was refused.
 */
async function checkRateLimitInPostgres(
  key: string,
  maxRequests: number,
  windowMs: number,
): Promise<RateLimitResult> {
  const stored = storedKey(key, windowMs);

  const result = await withTimeout(
    db.execute<CounterRow>(sql`
      WITH clock AS (
        SELECT (extract(epoch FROM now()) * 1000)::bigint AS ms
      ),
      w AS (
        SELECT ms / ${windowMs}::bigint AS bucket,
               (ms % ${windowMs}::bigint)::float8 / ${windowMs}::float8 AS progress
        FROM clock
      ),
      swept AS (
        DELETE FROM rate_limits
        WHERE (key, bucket) IN (
          SELECT key, bucket FROM rate_limits
          WHERE expires_at < now()
          LIMIT 200
          FOR UPDATE SKIP LOCKED
        )
      ),
      prev AS (
        SELECT COALESCE(
                 (SELECT r.count FROM rate_limits r
                  WHERE r.key = ${stored}::text
                    AND r.bucket = (SELECT bucket FROM w) - 1),
                 0
               )::float8 * (1 - (SELECT progress FROM w)) AS weighted
      ),
      hit AS (
        INSERT INTO rate_limits (key, bucket, count, expires_at)
        SELECT ${stored}::text, w.bucket, 1,
               now() + make_interval(secs => ${windowMs}::float8 * 2 / 1000)
        FROM w, prev
        WHERE prev.weighted < ${maxRequests}::float8
        ON CONFLICT (key, bucket) DO UPDATE
          SET count = rate_limits.count + 1
          WHERE rate_limits.count + (SELECT weighted FROM prev) < ${maxRequests}::float8
        RETURNING count
      )
      SELECT (SELECT count FROM hit) AS count,
             (SELECT weighted FROM prev) AS weighted,
             (SELECT progress FROM w) AS progress
    `),
    PIPELINE.rateLimit.storeTimeoutMs,
  );

  const row = result.rows[0];
  if (!row) throw new Error("the counter query returned no row");

  const weighted = Number(row.weighted);
  const progress = Number(row.progress);
  // The current window ends here. Used for Retry-After on a refusal.
  const resetMs = Math.max(0, Math.ceil((1 - progress) * windowMs));

  if (row.count == null) {
    return { allowed: false, remaining: 0, resetMs };
  }
  return {
    allowed: true,
    remaining: Math.max(
      0,
      Math.floor(maxRequests - weighted - Number(row.count)),
    ),
    resetMs,
  };
}

/**
 * Says which store the limiter is really using, by asking it. "memory" means
 * DATABASE_URL is not set and limits are per instance only. Throws if the
 * database does not answer or the `rate_limits` table is missing. Used by the
 * admin status route.
 */
export async function checkRateLimitStore(): Promise<
  { store: "postgres"; counters: number } | { store: "memory" }
> {
  if (!hasDatabase()) return { store: "memory" };
  const result = await withTimeout(
    db.execute<{ counters: number }>(
      sql`SELECT count(*)::int AS counters FROM rate_limits WHERE expires_at > now()`,
    ),
    PIPELINE.rateLimit.storeTimeoutMs,
  );
  return { store: "postgres", counters: Number(result.rows[0]?.counters ?? 0) };
}

// ── In-memory fallback ───────────────────────────────────────────────
//
// Reached when the database is not configured, or is configured but did not
// answer. Worth being blunt about what it is: each serverless instance keeps
// its own Map, so the real limit is the configured one multiplied by however
// many instances are warm, and it resets on every deploy and cold start. It
// stops a naive loop from one client and nothing more.
//
// It is kept because silently allowing everything would be worse, and because
// blocking all traffic on a database blip would be worse still. What is NOT
// acceptable is arriving here quietly: see the logging at both call sites
// below.

/** Report a failing store to Sentry once per instance. */
let reportedFallback = false;

/** Warn once per instance rather than on every request. */
let warnedUnconfigured = false;
function warnUnconfiguredOnce() {
  if (warnedUnconfigured) return;
  warnedUnconfigured = true;
  if (process.env.NODE_ENV === "production") {
    console.error(
      "[rate-limit] DATABASE_URL is not set. Rate limiting is per-instance " +
        "in-memory only, which does NOT hold across serverless instances and " +
        "resets on every deploy.",
    );
  }
}

interface RateLimitEntry {
  timestamps: number[];
  // Each entry is trimmed against its own window. Trimming every entry
  // against the window of whichever caller triggered the cleanup let a
  // 60-second image request erase identification hits older than a minute,
  // which cut the 15-minute limit to roughly five.
  windowMs: number;
}

const store = new Map<string, RateLimitEntry>();

const CLEANUP_INTERVAL = 5 * 60 * 1000;
let lastCleanup = Date.now();

function cleanup() {
  const now = Date.now();
  if (now - lastCleanup < CLEANUP_INTERVAL) return;
  lastCleanup = now;
  for (const [key, entry] of store) {
    const cutoff = now - entry.windowMs;
    entry.timestamps = entry.timestamps.filter((t) => t > cutoff);
    if (entry.timestamps.length === 0) store.delete(key);
  }
}

function checkRateLimitInMemory(
  key: string,
  maxRequests: number,
  windowMs: number,
): RateLimitResult {
  cleanup();

  const now = Date.now();
  const cutoff = now - windowMs;
  let entry = store.get(key);

  if (!entry) {
    entry = { timestamps: [], windowMs };
    store.set(key, entry);
  }
  entry.windowMs = windowMs;

  entry.timestamps = entry.timestamps.filter((t) => t > cutoff);

  if (entry.timestamps.length >= maxRequests) {
    const oldestInWindow = entry.timestamps[0];
    return {
      allowed: false,
      remaining: 0,
      resetMs: oldestInWindow + windowMs - now,
    };
  }

  entry.timestamps.push(now);
  return {
    allowed: true,
    remaining: maxRequests - entry.timestamps.length,
    resetMs: windowMs,
  };
}

/**
 * The database's own words for a failure, without the query. Drizzle wraps
 * driver errors in one whose message repeats the whole statement and its
 * parameters; the cause underneath is the short, useful part.
 */
function failureReason(error: unknown): string {
  const cause = error instanceof Error ? error.cause : undefined;
  const message =
    cause instanceof Error
      ? cause.message
      : error instanceof Error
        ? error.message
        : String(error);
  return scrubFailureMessage(message);
}

/**
 * Makes a failure message safe to log and to send to Sentry.
 *
 * The Neon driver rejects a malformed DATABASE_URL (saved with quotes around
 * it, say) with a message that ends "Connection string: <the whole value>",
 * password included. That message has no `cause`, so it used to reach the log
 * on every request and Sentry once. Anything after those words is dropped,
 * and so is anything shaped like an address. Found by the independent audit
 * of 2026-12-18. Exported for the limiter check.
 */
export function scrubFailureMessage(message: string): string {
  return message
    .split("\n")[0]
    .replace(/connection string:.*$/i, "connection string: [removed]")
    .replace(/[a-z][a-z0-9+.-]*:\/\/\S+/gi, "[address removed]")
    .slice(0, 200);
}

/**
 * Check if a request is within rate limits.
 * @param key - Unique identifier, as "<scope>:<user id or IP address>"
 * @param maxRequests - Max requests per window
 * @param windowMs - Window duration in milliseconds
 */
export async function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
): Promise<RateLimitResult> {
  if (!hasDatabase()) {
    warnUnconfiguredOnce();
    return checkRateLimitInMemory(key, maxRequests, windowMs);
  }

  try {
    return await checkRateLimitInPostgres(key, maxRequests, windowMs);
  } catch (err) {
    // The database did not answer. Fall back to the in-memory limiter rather
    // than blocking all traffic on a transient outage.
    //
    // The fallback is NOT equivalent protection. Each serverless instance
    // keeps its own Map, so the effective limit is multiplied by however many
    // instances are warm. It is a speed bump, not a limit.
    //
    // This used to be a bare `catch {}`, and later a log line nobody read:
    // the previous store was refusing every request for eleven days before
    // anyone looked. Loud on the way down is the whole point.
    const reason = failureReason(err);
    console.error(
      "[rate-limit] The counter store did not answer. Falling back to " +
        "per-instance in-memory limiting, which does NOT hold across instances:",
      reason,
    );
    // Once per instance, so an outage is one Sentry issue and not one per
    // request.
    if (!reportedFallback) {
      reportedFallback = true;
      reportUpstreamFailure("rate-limit-store", { error: new Error(reason) });
    }
    return checkRateLimitInMemory(key, maxRequests, windowMs);
  }
}
