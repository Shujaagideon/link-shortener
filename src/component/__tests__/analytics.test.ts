/// <reference types="vite/client" />

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "../_generated/api.js";
import { initConvexTest } from "../setup.test.js";

describe("analytics", () => {
  beforeEach(async () => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  async function setupWithClicks(t: ReturnType<typeof initConvexTest>) {
    await t.mutation(api.config.init, {});
    const { linkId, code } = await t.mutation(api.links.create, {
      destinationUrl: "https://example.com",
      createdBy: "user1",
      code: "analytics-test",
    });

    // Record various clicks
    await t.mutation(api.clicks.recordClick, {
      linkId,
      code,
      referrer: "https://google.com",
      country: "US",
      ip: "1.1.1.1",
    });
    await t.mutation(api.clicks.recordClick, {
      linkId,
      code,
      referrer: "https://google.com",
      country: "US",
      ip: "1.1.1.2",
    });
    await t.mutation(api.clicks.recordClick, {
      linkId,
      code,
      referrer: "https://twitter.com",
      country: "UK",
      ip: "2.2.2.2",
    });
    await t.mutation(api.clicks.recordClick, {
      linkId,
      code,
      country: "DE",
      ip: "3.3.3.3",
    });

    return { linkId, code };
  }

  // ─── clicksOverTime ─────────────────────────────────────────────

  describe("clicksOverTime", () => {
    test("returns click data grouped by day", async () => {
      const t = initConvexTest();
      const { code } = await setupWithClicks(t);

      const data = await t.query(api.analytics.clicksOverTime, {
        code,
        granularity: "day",
      });

      expect(data.length).toBeGreaterThan(0);
      // All clicks happened at the same time in tests, so there should be
      // one bucket with 4 clicks
      const totalClicks = data.reduce((sum, d) => sum + d.count, 0);
      expect(totalClicks).toBe(4);
    });

    test("returns hourly data", async () => {
      const t = initConvexTest();
      const { code } = await setupWithClicks(t);

      const data = await t.query(api.analytics.clicksOverTime, {
        code,
        granularity: "hour",
      });

      expect(data.length).toBeGreaterThan(0);
    });

    test("returns weekly data", async () => {
      const t = initConvexTest();
      const { code } = await setupWithClicks(t);

      const data = await t.query(api.analytics.clicksOverTime, {
        code,
        granularity: "week",
      });

      expect(data.length).toBeGreaterThan(0);
    });

    test("rejects invalid granularity", async () => {
      const t = initConvexTest();
      await t.mutation(api.config.init, {});

      await expect(
        t.query(api.analytics.clicksOverTime, {
          code: "test",
          granularity: "month",
        }),
      ).rejects.toThrow("Invalid granularity");
    });

    test("rejects reversed time range", async () => {
      const t = initConvexTest();
      await t.mutation(api.config.init, {});

      await expect(
        t.query(api.analytics.clicksOverTime, {
          code: "test",
          startTime: Date.now(),
          endTime: Date.now() - 1000,
        }),
      ).rejects.toThrow("startTime");
    });

    test("rejects oversized bucket ranges", async () => {
      const t = initConvexTest();
      await t.mutation(api.config.init, {});

      await expect(
        t.query(api.analytics.clicksOverTime, {
          code: "test",
          granularity: "hour",
          startTime: 0,
          endTime: 10 * 365 * 24 * 60 * 60 * 1000,
        }),
      ).rejects.toThrow("Maximum");
    });

    test("filters by time range", async () => {
      const t = initConvexTest();
      const { code } = await setupWithClicks(t);

      const now = Date.now();
      const data = await t.query(api.analytics.clicksOverTime, {
        code,
        startTime: now - 1000,
        endTime: now + 1000,
      });

      const totalClicks = data.reduce((sum, d) => sum + d.count, 0);
      expect(totalClicks).toBe(4);
    });

    test("returns empty for code with no clicks", async () => {
      const t = initConvexTest();
      await t.mutation(api.config.init, {});

      const data = await t.query(api.analytics.clicksOverTime, {
        code: "no-clicks",
      });

      const totalClicks = data.reduce((sum, d) => sum + d.count, 0);
      expect(totalClicks).toBe(0);
    });
  });

  // ─── topReferrers ──────────────────────────────────────────────

  describe("topReferrers", () => {
    test("returns referrers sorted by count", async () => {
      const t = initConvexTest();
      const { code } = await setupWithClicks(t);

      const referrers = await t.query(api.analytics.topReferrers, {
        code,
      });

      expect(referrers.length).toBeGreaterThan(0);
      // Google should be first (2 clicks)
      expect(referrers[0].referrer).toBe("https://google.com");
      expect(referrers[0].count).toBe(2);
    });

    test("labels direct traffic", async () => {
      const t = initConvexTest();
      const { code } = await setupWithClicks(t);

      const referrers = await t.query(api.analytics.topReferrers, {
        code,
      });

      // One click had no referrer
      const direct = referrers.find((r) => r.referrer === "(direct)");
      expect(direct).toBeDefined();
      expect(direct!.count).toBe(1);
    });

    test("respects limit", async () => {
      const t = initConvexTest();
      const { code } = await setupWithClicks(t);

      const referrers = await t.query(api.analytics.topReferrers, {
        code,
        limit: 1,
      });

      expect(referrers).toHaveLength(1);
      expect(referrers[0].referrer).toBe("https://google.com");
    });

    test("rejects reversed time range", async () => {
      const t = initConvexTest();
      await t.mutation(api.config.init, {});

      await expect(
        t.query(api.analytics.topReferrers, {
          code: "test",
          startTime: Date.now(),
          endTime: Date.now() - 1000,
        }),
      ).rejects.toThrow("startTime");
    });
  });

  // ─── geoBreakdown ─────────────────────────────────────────────

  describe("geoBreakdown", () => {
    test("returns countries sorted by count", async () => {
      const t = initConvexTest();
      const { code } = await setupWithClicks(t);

      const geo = await t.query(api.analytics.geoBreakdown, { code });

      expect(geo.length).toBeGreaterThan(0);
      // US should be first (2 clicks)
      expect(geo[0].country).toBe("US");
      expect(geo[0].count).toBe(2);
    });

    test("includes all countries", async () => {
      const t = initConvexTest();
      const { code } = await setupWithClicks(t);

      const geo = await t.query(api.analytics.geoBreakdown, { code });

      const countries = geo.map((g) => g.country);
      expect(countries).toContain("US");
      expect(countries).toContain("UK");
      expect(countries).toContain("DE");
    });

    test("rejects reversed time range", async () => {
      const t = initConvexTest();
      await t.mutation(api.config.init, {});

      await expect(
        t.query(api.analytics.geoBreakdown, {
          code: "test",
          startTime: Date.now(),
          endTime: Date.now() - 1000,
        }),
      ).rejects.toThrow("startTime");
    });
  });

  // ─── linkStats ─────────────────────────────────────────────────

  describe("linkStats", () => {
    test("returns comprehensive stats", async () => {
      const t = initConvexTest();
      const { code } = await setupWithClicks(t);

      const stats = await t.query(api.analytics.linkStats, { code });

      expect(stats.totalClicks).toBe(4);
      expect(stats.uniqueVisitors).toBe(4);
      expect(stats.topReferrer).toBe("https://google.com");
      expect(stats.topCountry).toBe("US");
      expect(stats.lastClickAt).toBeDefined();
    });

    test("throws for non-existent link", async () => {
      const t = initConvexTest();

      await expect(
        t.query(api.analytics.linkStats, { code: "nonexistent" }),
      ).rejects.toThrow("not found");
    });

    test("returns zero stats for link with no clicks", async () => {
      const t = initConvexTest();
      await t.mutation(api.config.init, {});
      const { code } = await t.mutation(api.links.create, {
        destinationUrl: "https://example.com",
        createdBy: "user1",
        code: "no-clicks-link",
      });

      const stats = await t.query(api.analytics.linkStats, { code });

      expect(stats.totalClicks).toBe(0);
      expect(stats.uniqueVisitors).toBe(0);
      expect(stats.topReferrer).toBeNull();
      expect(stats.topCountry).toBeNull();
      expect(stats.lastClickAt).toBeNull();
    });
  });
});
