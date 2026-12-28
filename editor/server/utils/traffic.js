import fs from "node:fs";
import path from "node:path";
import { readSetting } from "./env.js";
import { SITE_ROOT } from "./paths.js";

/**
 * Traffic numbers come from Vercel Web Analytics, which only promises a month of
 * history on the free plan. So every sync copies the daily numbers into a file
 * here (git-ignored, because the repo is public) and days are never removed.
 *
 * { syncedAt, days: { "YYYY-MM-DD": { views, visitors, pages, referrers, countries, devices } } }
 * where the last four map a name to [views, visitors].
 */
const STORE = path.join(SITE_ROOT, "editor", ".traffic.json");
const DAYS_TO_ASK_FOR = 30;
const BREAKDOWNS = {
  pages: "requestPath",
  referrers: "referrerHostname",
  countries: "country",
  devices: "deviceType",
};

export class TrafficError extends Error {}

export function readStore() {
  if (!fs.existsSync(STORE)) return { syncedAt: null, days: {} };
  return JSON.parse(fs.readFileSync(STORE, "utf-8"));
}

function writeStore(store) {
  // Written aside and renamed, so a crash can't leave half a file
  fs.writeFileSync(`${STORE}.tmp`, JSON.stringify(store));
  fs.renameSync(`${STORE}.tmp`, STORE);
}

export const hasToken = () => Boolean(readSetting("VERCEL_TOKEN"));

async function query(by, since, until) {
  const url = new URL("/v1/query/web-analytics/visits/aggregate", readSetting("VERCEL_API_URL") || "https://api.vercel.com");
  url.search = new URLSearchParams({
    projectId: readSetting("VERCEL_PROJECT") || "leonjacobs-site",
    slug: readSetting("VERCEL_TEAM") || "leon-jacobs-projects",
    by,
    since: `${since}T00:00:00.000Z`,
    until: `${until}T23:59:59.999Z`,
    limit: "100",
  });

  let res;
  try {
    res = await fetch(url, {
      headers: { Authorization: `Bearer ${readSetting("VERCEL_TOKEN")}` },
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new TrafficError("Couldn't reach Vercel. Check your connection.");
  }
  const body = await res.json().catch(() => ({}));
  if (res.ok && Array.isArray(body.data)) return body.data;
  if (res.status === 401 || res.status === 403) {
    throw new TrafficError("Vercel didn't accept the token. It may have expired, or may not cover the team this site is in. Check VERCEL_TOKEN in editor/.env.");
  }
  throw new TrafficError(body.error?.message ? `Vercel says: ${body.error.message}` : `Vercel answered with an error (${res.status}).`);
}

const isoDay = (date) => date.toISOString().slice(0, 10);

/** Bring the local copy up to date. Only days whose numbers changed are fetched in detail. */
export async function syncTraffic() {
  const store = readStore();
  const today = new Date();
  const start = new Date(today.getTime() - (DAYS_TO_ASK_FOR - 1) * 86_400_000);
  const totals = await query("day", isoDay(start), isoDay(today));

  for (const { timestamp, pageviews, visitors } of totals) {
    const day = isoDay(new Date(timestamp));
    const known = store.days[day];
    if (!pageviews || (known?.views === pageviews && known?.visitors === visitors)) continue;

    const lists = await Promise.all(Object.values(BREAKDOWNS).map((dimension) => query(dimension, day, day)));
    const entry = { views: pageviews, visitors };
    Object.entries(BREAKDOWNS).forEach(([name, dimension], i) => {
      entry[name] = Object.fromEntries(lists[i].map((row) => [row[dimension] || "", [row.pageviews, row.visitors]]));
    });
    store.days[day] = entry;
  }

  store.syncedAt = today.toISOString();
  writeStore(store);
  return store;
}
