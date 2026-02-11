import { v } from "convex/values";
import { query } from "./_generated/server.js";

/**
 * Time granularity for click aggregation.
 */
const GRANULARITY_MS: Record<string, number> = {
  hour: 60 * 60 * 1000,
  day: 24 * 60 * 60 * 1000,
  week: 7 * 24 * 60 * 60 * 1000,
};
const MAX_BUCKETS = 2_000;

/**
 * Get click counts over time for a specific link.
 *
 * Returns an array of { timestamp, count } objects where timestamp
 * is the start of each time bucket.
 *
 * Defaults to the last 30 days with daily granularity.
 * Max 10,000 click records are scanned per query to prevent timeouts.
 */
export const clicksOverTime = query({
  args: {
    code: v.string(),
    startTime: v.optional(v.number()),
    endTime: v.optional(v.number()),
    granularity: v.optional(v.string()),
  },
  returns: v.array(
    v.object({
      timestamp: v.number(),
      count: v.number(),
    }),
  ),
  handler: async (ctx, args) => {
    const now = Date.now();
    const granularity = args.granularity ?? "day";
    const bucketMs = GRANULARITY_MS[granularity];
    if (!bucketMs) {
      throw new Error('Invalid granularity. Use "hour", "day", or "week".');
    }

    const endTime = args.endTime ?? now;
    const startTime = args.startTime ?? endTime - 30 * 24 * 60 * 60 * 1000;
    if (startTime > endTime) {
      throw new Error("startTime must be less than or equal to endTime");
    }
    const bucketCount = Math.floor((endTime - startTime) / bucketMs) + 1;
    if (bucketCount > MAX_BUCKETS) {
      throw new Error(
        `Time range too large for selected granularity. Maximum ${MAX_BUCKETS} buckets.`,
      );
    }

    // Use the index on [code, timestamp] for efficient range queries
    const clicks = await ctx.db
      .query("clicks")
      .withIndex("by_code_timestamp", (q) =>
        q
          .eq("code", args.code)
          .gte("timestamp", startTime)
          .lte("timestamp", endTime),
      )
      .take(10_000);

    // Aggregate into time buckets
    const buckets = new Map<number, number>();

    for (const click of clicks) {
      const bucketStart = Math.floor(click.timestamp / bucketMs) * bucketMs;
      buckets.set(bucketStart, (buckets.get(bucketStart) ?? 0) + 1);
    }

    // Generate all buckets in range (include zeros for missing buckets)
    const result: { timestamp: number; count: number }[] = [];
    let current = Math.floor(startTime / bucketMs) * bucketMs;
    while (current <= endTime) {
      result.push({
        timestamp: current,
        count: buckets.get(current) ?? 0,
      });
      current += bucketMs;
    }

    return result;
  },
});

/**
 * Get the top referrers for a specific link.
 * Returns referrer strings with their click counts, sorted descending.
 */
export const topReferrers = query({
  args: {
    code: v.string(),
    limit: v.optional(v.number()),
    startTime: v.optional(v.number()),
    endTime: v.optional(v.number()),
  },
  returns: v.array(
    v.object({
      referrer: v.string(),
      count: v.number(),
    }),
  ),
  handler: async (ctx, args) => {
    const limit = args.limit ?? 10;
    const now = Date.now();
    const endTime = args.endTime ?? now;
    const startTime = args.startTime ?? 0;
    if (startTime > endTime) {
      throw new Error("startTime must be less than or equal to endTime");
    }

    const clicks = await ctx.db
      .query("clicks")
      .withIndex("by_code_timestamp", (q) =>
        q
          .eq("code", args.code)
          .gte("timestamp", startTime)
          .lte("timestamp", endTime),
      )
      .take(10_000);

    // Count by referrer
    const referrerCounts = new Map<string, number>();
    for (const click of clicks) {
      const ref = click.referrer ?? "(direct)";
      referrerCounts.set(ref, (referrerCounts.get(ref) ?? 0) + 1);
    }

    // Sort and limit
    return Array.from(referrerCounts.entries())
      .map(([referrer, count]) => ({ referrer, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);
  },
});

/**
 * Get geographic breakdown of clicks for a specific link.
 * Returns country codes with their click counts.
 */
export const geoBreakdown = query({
  args: {
    code: v.string(),
    startTime: v.optional(v.number()),
    endTime: v.optional(v.number()),
  },
  returns: v.array(
    v.object({
      country: v.string(),
      count: v.number(),
    }),
  ),
  handler: async (ctx, args) => {
    const now = Date.now();
    const endTime = args.endTime ?? now;
    const startTime = args.startTime ?? 0;
    if (startTime > endTime) {
      throw new Error("startTime must be less than or equal to endTime");
    }

    const clicks = await ctx.db
      .query("clicks")
      .withIndex("by_code_timestamp", (q) =>
        q
          .eq("code", args.code)
          .gte("timestamp", startTime)
          .lte("timestamp", endTime),
      )
      .take(10_000);

    // Count by country
    const countryCounts = new Map<string, number>();
    for (const click of clicks) {
      const country = click.country ?? "Unknown";
      countryCounts.set(country, (countryCounts.get(country) ?? 0) + 1);
    }

    return Array.from(countryCounts.entries())
      .map(([country, count]) => ({ country, count }))
      .sort((a, b) => b.count - a.count);
  },
});

/**
 * Get summary stats for a specific link.
 * Includes total clicks, unique visitor estimate, top referrer, etc.
 */
export const linkStats = query({
  args: {
    code: v.string(),
  },
  returns: v.object({
    totalClicks: v.number(),
    uniqueVisitors: v.number(),
    topReferrer: v.union(v.null(), v.string()),
    topCountry: v.union(v.null(), v.string()),
    lastClickAt: v.union(v.null(), v.number()),
  }),
  handler: async (ctx, args) => {
    // Get the link first for the denormalized click count
    const link = await ctx.db
      .query("links")
      .withIndex("by_code", (q) => q.eq("code", args.code))
      .first();

    if (!link) {
      throw new Error(`Link with code "${args.code}" not found`);
    }

    // Get recent clicks for detailed stats
    const clicks = await ctx.db
      .query("clicks")
      .withIndex("by_code_timestamp", (q) => q.eq("code", args.code))
      .order("desc")
      .take(10_000);

    // Count unique IP hashes as an approximation of unique visitors
    const uniqueIps = new Set<string>();
    const referrerCounts = new Map<string, number>();
    const countryCounts = new Map<string, number>();

    for (const click of clicks) {
      if (click.ipHash) {
        uniqueIps.add(click.ipHash);
      }
      const ref = click.referrer ?? "(direct)";
      referrerCounts.set(ref, (referrerCounts.get(ref) ?? 0) + 1);
      const country = click.country ?? "Unknown";
      countryCounts.set(country, (countryCounts.get(country) ?? 0) + 1);
    }

    // Find top referrer and country
    let topReferrer: string | null = null;
    let maxRefCount = 0;
    for (const [ref, count] of referrerCounts) {
      if (count > maxRefCount) {
        topReferrer = ref;
        maxRefCount = count;
      }
    }

    let topCountry: string | null = null;
    let maxCountryCount = 0;
    for (const [country, count] of countryCounts) {
      if (count > maxCountryCount) {
        topCountry = country;
        maxCountryCount = count;
      }
    }

    return {
      totalClicks: link.clickCount,
      uniqueVisitors: uniqueIps.size,
      topReferrer,
      topCountry,
      lastClickAt: clicks.length > 0 ? clicks[0].timestamp : null,
    };
  },
});
