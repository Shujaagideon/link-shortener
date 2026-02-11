/// <reference types="vite/client" />

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "../_generated/api.js";
import { initConvexTest } from "../setup.test.js";

describe("clicks", () => {
  beforeEach(async () => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  async function setupConfigAndLink(t: ReturnType<typeof initConvexTest>) {
    await t.mutation(api.config.init, {});
    const result = await t.mutation(api.links.create, {
      destinationUrl: "https://example.com",
      createdBy: "user1",
      code: "test-link",
    });
    return result;
  }

  test("records a click and increments count", async () => {
    const t = initConvexTest();
    const { linkId, code } = await setupConfigAndLink(t);

    await t.mutation(api.clicks.recordClick, {
      linkId,
      code,
      referrer: "https://google.com",
      userAgent: "Mozilla/5.0",
      ip: "192.168.1.1",
    });

    const link = await t.query(api.links.get, { code });
    expect(link!.clickCount).toBe(1);
  });

  test("records multiple clicks", async () => {
    const t = initConvexTest();
    const { linkId, code } = await setupConfigAndLink(t);

    for (let i = 0; i < 5; i++) {
      await t.mutation(api.clicks.recordClick, {
        linkId,
        code,
        ip: `192.168.1.${i}`,
      });
    }

    const link = await t.query(api.links.get, { code });
    expect(link!.clickCount).toBe(5);
  });

  test("records UTM parameters", async () => {
    const t = initConvexTest();
    const { linkId, code } = await setupConfigAndLink(t);

    await t.mutation(api.clicks.recordClick, {
      linkId,
      code,
      utmSource: "twitter",
      utmMedium: "social",
      utmCampaign: "launch",
      utmTerm: "product",
      utmContent: "cta-button",
    });

    // Verify through analytics
    const stats = await t.query(api.analytics.linkStats, { code });
    expect(stats.totalClicks).toBe(1);
  });

  test("hashes IP addresses", async () => {
    const t = initConvexTest();
    const { linkId, code } = await setupConfigAndLink(t);

    // Record two clicks from same IP
    await t.mutation(api.clicks.recordClick, {
      linkId,
      code,
      ip: "192.168.1.1",
    });
    await t.mutation(api.clicks.recordClick, {
      linkId,
      code,
      ip: "192.168.1.1",
    });

    // Both should have the same ipHash (same day, same salt)
    const stats = await t.query(api.analytics.linkStats, { code });
    expect(stats.uniqueVisitors).toBe(1); // Same IP = 1 unique visitor
  });

  test("truncates overly long referrer and user agent", async () => {
    const t = initConvexTest();
    const { linkId, code } = await setupConfigAndLink(t);

    const longString = "a".repeat(5000);

    // Should not throw even with very long strings
    await t.mutation(api.clicks.recordClick, {
      linkId,
      code,
      referrer: longString,
      userAgent: longString,
    });

    const link = await t.query(api.links.get, { code });
    expect(link!.clickCount).toBe(1);
  });

  test("records click with country", async () => {
    const t = initConvexTest();
    const { linkId, code } = await setupConfigAndLink(t);

    await t.mutation(api.clicks.recordClick, {
      linkId,
      code,
      country: "US",
    });

    const geo = await t.query(api.analytics.geoBreakdown, { code });
    expect(geo).toHaveLength(1);
    expect(geo[0].country).toBe("US");
    expect(geo[0].count).toBe(1);
  });

  test("records click without optional fields", async () => {
    const t = initConvexTest();
    const { linkId, code } = await setupConfigAndLink(t);

    // Minimal click - just required fields
    await t.mutation(api.clicks.recordClick, {
      linkId,
      code,
    });

    const link = await t.query(api.links.get, { code });
    expect(link!.clickCount).toBe(1);
  });
});
