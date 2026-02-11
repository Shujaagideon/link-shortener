/// <reference types="vite/client" />

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "../_generated/api.js";
import { initConvexTest } from "../setup.test.js";

describe("config", () => {
  beforeEach(async () => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  test("initializes with defaults", async () => {
    const t = initConvexTest();

    await t.mutation(api.config.init, {});

    const config = await t.query(api.config.get);
    expect(config).not.toBeNull();
    expect(config!.defaultRedirectType).toBe(302);
    expect(config!.defaultUtmConfig).toBe("passthrough");
    expect(config!.rateLimitPerMinute).toBe(60);
    expect(config!.rateLimitEnabled).toBe(true);
  });

  test("initializes with custom values", async () => {
    const t = initConvexTest();

    await t.mutation(api.config.init, {
      defaultRedirectType: 301,
      defaultUtmConfig: "capture",
      rateLimitPerMinute: 30,
      rateLimitEnabled: false,
    });

    const config = await t.query(api.config.get);
    expect(config!.defaultRedirectType).toBe(301);
    expect(config!.defaultUtmConfig).toBe("capture");
    expect(config!.rateLimitPerMinute).toBe(30);
    expect(config!.rateLimitEnabled).toBe(false);
  });

  test("init is idempotent", async () => {
    const t = initConvexTest();

    await t.mutation(api.config.init, { defaultRedirectType: 301 });
    await t.mutation(api.config.init, { defaultRedirectType: 302 });

    const config = await t.query(api.config.get);
    // Should keep the first init's value
    expect(config!.defaultRedirectType).toBe(301);
  });

  test("updates config values", async () => {
    const t = initConvexTest();
    await t.mutation(api.config.init, {});

    await t.mutation(api.config.update, {
      defaultRedirectType: 301,
      rateLimitPerMinute: 100,
    });

    const config = await t.query(api.config.get);
    expect(config!.defaultRedirectType).toBe(301);
    expect(config!.rateLimitPerMinute).toBe(100);
    // Unchanged values should remain
    expect(config!.defaultUtmConfig).toBe("passthrough");
  });

  test("update throws when not initialized", async () => {
    const t = initConvexTest();

    await expect(
      t.mutation(api.config.update, { defaultRedirectType: 301 }),
    ).rejects.toThrow("not initialized");
  });

  test("update rejects invalid redirect type", async () => {
    const t = initConvexTest();
    await t.mutation(api.config.init, {});

    await expect(
      t.mutation(api.config.update, {
        defaultRedirectType: 200 as any,
      }),
    ).rejects.toThrow();
  });

  test("update rejects invalid UTM config", async () => {
    const t = initConvexTest();
    await t.mutation(api.config.init, {});

    await expect(
      t.mutation(api.config.update, { defaultUtmConfig: "invalid" as any }),
    ).rejects.toThrow();
  });

  test("update rejects invalid rate limit", async () => {
    const t = initConvexTest();
    await t.mutation(api.config.init, {});

    await expect(
      t.mutation(api.config.update, { rateLimitPerMinute: 0 }),
    ).rejects.toThrow("at least 1");
  });

  test("get returns null when not initialized", async () => {
    const t = initConvexTest();

    const config = await t.query(api.config.get);
    expect(config).toBeNull();
  });

  test("public config does not expose daily salt", async () => {
    const t = initConvexTest();
    await t.mutation(api.config.init, {});

    const config = await t.query(api.config.get);
    expect(config).not.toBeNull();
    // The salt fields should not be present in the public API
    expect((config as Record<string, unknown>)["dailySalt"]).toBeUndefined();
    expect(
      (config as Record<string, unknown>)["dailySaltDate"],
    ).toBeUndefined();
  });
});
