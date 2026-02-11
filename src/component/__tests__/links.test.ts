/// <reference types="vite/client" />

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api, internal } from "../_generated/api.js";
import { initConvexTest } from "../setup.test.js";

describe("links", () => {
  beforeEach(async () => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  async function setupConfig(t: ReturnType<typeof initConvexTest>) {
    await t.mutation(api.config.init, {});
  }

  // ─── create ────────────────────────────────────────────────────────

  describe("create", () => {
    test("creates a link with auto-generated code", async () => {
      const t = initConvexTest();
      await setupConfig(t);

      const result = await t.mutation(api.links.create, {
        destinationUrl: "https://example.com",
        createdBy: "user1",
      });

      expect(result.code).toBeDefined();
      expect(result.code).toHaveLength(7);
      expect(result.linkId).toBeDefined();
    });

    test("creates a link with custom code", async () => {
      const t = initConvexTest();
      await setupConfig(t);

      const result = await t.mutation(api.links.create, {
        destinationUrl: "https://example.com",
        createdBy: "user1",
        code: "my-link",
      });

      expect(result.code).toBe("my-link");
    });

    test("rejects duplicate custom codes", async () => {
      const t = initConvexTest();
      await setupConfig(t);

      await t.mutation(api.links.create, {
        destinationUrl: "https://example.com",
        createdBy: "user1",
        code: "duplicate",
      });

      await expect(
        t.mutation(api.links.create, {
          destinationUrl: "https://other.com",
          createdBy: "user2",
          code: "duplicate",
        }),
      ).rejects.toThrow('Code "duplicate" is already in use');
    });

    test("rejects invalid URL schemes", async () => {
      const t = initConvexTest();
      await setupConfig(t);

      await expect(
        t.mutation(api.links.create, {
          destinationUrl: "javascript:alert(1)",
          createdBy: "user1",
        }),
      ).rejects.toThrow("not allowed");
    });

    test("rejects data: URLs", async () => {
      const t = initConvexTest();
      await setupConfig(t);

      await expect(
        t.mutation(api.links.create, {
          destinationUrl: "data:text/html,<script>alert(1)</script>",
          createdBy: "user1",
        }),
      ).rejects.toThrow("not allowed");
    });

    test("rejects file: URLs", async () => {
      const t = initConvexTest();
      await setupConfig(t);

      await expect(
        t.mutation(api.links.create, {
          destinationUrl: "file:///etc/passwd",
          createdBy: "user1",
        }),
      ).rejects.toThrow("not allowed");
    });

    test("rejects URLs with embedded credentials", async () => {
      const t = initConvexTest();
      await setupConfig(t);

      await expect(
        t.mutation(api.links.create, {
          destinationUrl: "https://admin:password@example.com",
          createdBy: "user1",
        }),
      ).rejects.toThrow("credentials");
    });

    test("rejects empty URLs", async () => {
      const t = initConvexTest();
      await setupConfig(t);

      await expect(
        t.mutation(api.links.create, {
          destinationUrl: "",
          createdBy: "user1",
        }),
      ).rejects.toThrow("empty");
    });

    test("rejects invalid custom codes", async () => {
      const t = initConvexTest();
      await setupConfig(t);

      await expect(
        t.mutation(api.links.create, {
          destinationUrl: "https://example.com",
          createdBy: "user1",
          code: "-invalid",
        }),
      ).rejects.toThrow("must start with");
    });

    test("rejects invalid redirect type", async () => {
      const t = initConvexTest();
      await setupConfig(t);

      await expect(
        t.mutation(api.links.create, {
          destinationUrl: "https://example.com",
          createdBy: "user1",
          redirectType: 200 as any,
        }),
      ).rejects.toThrow();
    });

    test("creates with password", async () => {
      const t = initConvexTest();
      await setupConfig(t);

      const result = await t.mutation(api.links.create, {
        destinationUrl: "https://example.com",
        createdBy: "user1",
        password: "secret123",
      });

      const link = await t.query(api.links.get, { code: result.code });
      expect(link).not.toBeNull();
      expect(link!.hasPassword).toBe(true);
    });

    test("creates with expiration", async () => {
      const t = initConvexTest();
      await setupConfig(t);

      const futureTime = Date.now() + 86400000; // +1 day
      const result = await t.mutation(api.links.create, {
        destinationUrl: "https://example.com",
        createdBy: "user1",
        expiresAt: futureTime,
      });

      const link = await t.query(api.links.get, { code: result.code });
      expect(link!.expiresAt).toBe(futureTime);
    });

    test("rejects expiration in the past", async () => {
      const t = initConvexTest();
      await setupConfig(t);

      await expect(
        t.mutation(api.links.create, {
          destinationUrl: "https://example.com",
          createdBy: "user1",
          expiresAt: Date.now() - 1000,
        }),
      ).rejects.toThrow("future");
    });

    test("creates with metadata", async () => {
      const t = initConvexTest();
      await setupConfig(t);

      const result = await t.mutation(api.links.create, {
        destinationUrl: "https://example.com",
        createdBy: "user1",
        metadata: { title: "My Link", tags: ["test", "example"] },
      });

      const link = await t.query(api.links.get, { code: result.code });
      expect(link!.metadata?.title).toBe("My Link");
      expect(link!.metadata?.tags).toEqual(["test", "example"]);
    });

    test("creates with UTM config", async () => {
      const t = initConvexTest();
      await setupConfig(t);

      const result = await t.mutation(api.links.create, {
        destinationUrl: "https://example.com",
        createdBy: "user1",
        utmConfig: "capture",
      });

      const link = await t.query(api.links.get, { code: result.code });
      expect(link!.utmConfig).toBe("capture");
    });

    test("uses config default UTM when link-level UTM is not provided", async () => {
      const t = initConvexTest();
      await t.mutation(api.config.init, {
        defaultUtmConfig: "strip",
      });

      const result = await t.mutation(api.links.create, {
        destinationUrl: "https://example.com",
        createdBy: "user1",
      });

      const link = await t.query(api.links.get, { code: result.code });
      expect(link!.utmConfig).toBe("strip");
    });

    test("throws when config not initialized", async () => {
      const t = initConvexTest();

      await expect(
        t.mutation(api.links.create, {
          destinationUrl: "https://example.com",
          createdBy: "user1",
        }),
      ).rejects.toThrow("not initialized");
    });

    test("enforces rate limiting", async () => {
      const t = initConvexTest();
      await t.mutation(api.config.init, {
        rateLimitPerMinute: 2,
        rateLimitEnabled: true,
      });

      await t.mutation(api.links.create, {
        destinationUrl: "https://example1.com",
        createdBy: "user1",
      });
      await t.mutation(api.links.create, {
        destinationUrl: "https://example2.com",
        createdBy: "user1",
      });

      await expect(
        t.mutation(api.links.create, {
          destinationUrl: "https://example3.com",
          createdBy: "user1",
        }),
      ).rejects.toThrow("Rate limit exceeded");
    });

    test("rate limiting is per-user", async () => {
      const t = initConvexTest();
      await t.mutation(api.config.init, {
        rateLimitPerMinute: 1,
        rateLimitEnabled: true,
      });

      await t.mutation(api.links.create, {
        destinationUrl: "https://example1.com",
        createdBy: "user1",
      });

      // Different user should not be affected
      const result = await t.mutation(api.links.create, {
        destinationUrl: "https://example2.com",
        createdBy: "user2",
      });
      expect(result.code).toBeDefined();
    });

    test("rate limiting can be disabled", async () => {
      const t = initConvexTest();
      await t.mutation(api.config.init, {
        rateLimitPerMinute: 1,
        rateLimitEnabled: false,
      });

      await t.mutation(api.links.create, {
        destinationUrl: "https://example1.com",
        createdBy: "user1",
      });

      // Should not throw even though limit is 1
      const result = await t.mutation(api.links.create, {
        destinationUrl: "https://example2.com",
        createdBy: "user1",
      });
      expect(result.code).toBeDefined();
    });
  });

  // ─── resolve ───────────────────────────────────────────────────────

  describe("resolve", () => {
    test("resolves an active link", async () => {
      const t = initConvexTest();
      await setupConfig(t);

      const { code } = await t.mutation(api.links.create, {
        destinationUrl: "https://example.com/page",
        createdBy: "user1",
      });

      const resolved = await t.query(api.links.resolve, { code });
      expect(resolved).not.toBeNull();
      expect(resolved!.destinationUrl).toBe("https://example.com/page");
      expect(resolved!.redirectType).toBe(302);
      expect(resolved!.isPasswordProtected).toBe(false);
    });

    test("returns null for revoked links", async () => {
      const t = initConvexTest();
      await setupConfig(t);

      const { code } = await t.mutation(api.links.create, {
        destinationUrl: "https://example.com",
        createdBy: "user1",
      });

      await t.mutation(api.links.revoke, { code, createdBy: "user1" });

      const resolved = await t.query(api.links.resolve, { code });
      expect(resolved).toBeNull();
    });

    test("returns null for non-existent codes", async () => {
      const t = initConvexTest();

      const resolved = await t.query(api.links.resolve, {
        code: "nonexistent",
      });
      expect(resolved).toBeNull();
    });

    test("indicates password-protected links", async () => {
      const t = initConvexTest();
      await setupConfig(t);

      const { code } = await t.mutation(api.links.create, {
        destinationUrl: "https://example.com",
        createdBy: "user1",
        password: "secret",
      });

      const resolved = await t.query(api.links.resolve, { code });
      expect(resolved!.isPasswordProtected).toBe(true);
    });
  });

  // ─── update ────────────────────────────────────────────────────────

  describe("update", () => {
    test("updates destination URL", async () => {
      const t = initConvexTest();
      await setupConfig(t);

      const { code } = await t.mutation(api.links.create, {
        destinationUrl: "https://old.com",
        createdBy: "user1",
      });

      await t.mutation(api.links.update, {
        code,
        createdBy: "user1",
        destinationUrl: "https://new.com",
      });

      const link = await t.query(api.links.get, { code });
      expect(link!.destinationUrl).toBe("https://new.com/");
    });

    test("rejects update from non-owner", async () => {
      const t = initConvexTest();
      await setupConfig(t);

      const { code } = await t.mutation(api.links.create, {
        destinationUrl: "https://example.com",
        createdBy: "user1",
      });

      await expect(
        t.mutation(api.links.update, {
          code,
          createdBy: "user2",
          destinationUrl: "https://evil.com",
        }),
      ).rejects.toThrow("Not authorized");
    });

    test("updates redirect type", async () => {
      const t = initConvexTest();
      await setupConfig(t);

      const { code } = await t.mutation(api.links.create, {
        destinationUrl: "https://example.com",
        createdBy: "user1",
        redirectType: 302,
      });

      await t.mutation(api.links.update, {
        code,
        createdBy: "user1",
        redirectType: 301,
      });

      const resolved = await t.query(api.links.resolve, { code });
      expect(resolved!.redirectType).toBe(301);
    });

    test("can add password to existing link", async () => {
      const t = initConvexTest();
      await setupConfig(t);

      const { code } = await t.mutation(api.links.create, {
        destinationUrl: "https://example.com",
        createdBy: "user1",
      });

      await t.mutation(api.links.update, {
        code,
        createdBy: "user1",
        password: "newpass",
      });

      const link = await t.query(api.links.get, { code });
      expect(link!.hasPassword).toBe(true);
    });

    test("can remove password from link", async () => {
      const t = initConvexTest();
      await setupConfig(t);

      const { code } = await t.mutation(api.links.create, {
        destinationUrl: "https://example.com",
        createdBy: "user1",
        password: "secret",
      });

      await t.mutation(api.links.update, {
        code,
        createdBy: "user1",
        password: null,
      });

      const link = await t.query(api.links.get, { code });
      expect(link!.hasPassword).toBe(false);
    });
  });

  // ─── revoke ────────────────────────────────────────────────────────

  describe("revoke", () => {
    test("revokes a link", async () => {
      const t = initConvexTest();
      await setupConfig(t);

      const { code } = await t.mutation(api.links.create, {
        destinationUrl: "https://example.com",
        createdBy: "user1",
      });

      await t.mutation(api.links.revoke, { code, createdBy: "user1" });

      const link = await t.query(api.links.get, { code });
      expect(link!.isActive).toBe(false);
    });

    test("rejects revoke from non-owner", async () => {
      const t = initConvexTest();
      await setupConfig(t);

      const { code } = await t.mutation(api.links.create, {
        destinationUrl: "https://example.com",
        createdBy: "user1",
      });

      await expect(
        t.mutation(api.links.revoke, { code, createdBy: "user2" }),
      ).rejects.toThrow("Not authorized");
    });
  });

  // ─── hardDelete ────────────────────────────────────────────────────

  describe("hardDelete", () => {
    test("deletes a link permanently", async () => {
      const t = initConvexTest();
      await setupConfig(t);

      const { code } = await t.mutation(api.links.create, {
        destinationUrl: "https://example.com",
        createdBy: "user1",
      });

      await t.mutation(api.links.hardDelete, {
        code,
        createdBy: "user1",
      });

      const link = await t.query(api.links.get, { code });
      expect(link).toBeNull();
    });

    test("rejects delete from non-owner", async () => {
      const t = initConvexTest();
      await setupConfig(t);

      const { code } = await t.mutation(api.links.create, {
        destinationUrl: "https://example.com",
        createdBy: "user1",
      });

      await expect(
        t.mutation(api.links.hardDelete, { code, createdBy: "user2" }),
      ).rejects.toThrow("Not authorized");
    });
  });

  // ─── listByUser ────────────────────────────────────────────────────

  describe("listByUser", () => {
    test("lists links for a user", async () => {
      const t = initConvexTest();
      await setupConfig(t);

      await t.mutation(api.links.create, {
        destinationUrl: "https://example1.com",
        createdBy: "user1",
      });
      await t.mutation(api.links.create, {
        destinationUrl: "https://example2.com",
        createdBy: "user1",
      });
      await t.mutation(api.links.create, {
        destinationUrl: "https://example3.com",
        createdBy: "user2",
      });

      const user1Links = await t.query(api.links.listByUser, {
        createdBy: "user1",
      });
      expect(user1Links).toHaveLength(2);

      const user2Links = await t.query(api.links.listByUser, {
        createdBy: "user2",
      });
      expect(user2Links).toHaveLength(1);
    });

    test("respects limit parameter", async () => {
      const t = initConvexTest();
      await setupConfig(t);

      for (let i = 0; i < 5; i++) {
        await t.mutation(api.links.create, {
          destinationUrl: `https://example${i}.com`,
          createdBy: "user1",
        });
      }

      const links = await t.query(api.links.listByUser, {
        createdBy: "user1",
        limit: 3,
      });
      expect(links).toHaveLength(3);
    });
  });

  // ─── checkPassword ─────────────────────────────────────────────────

  describe("checkPassword", () => {
    test("returns true for correct password", async () => {
      const t = initConvexTest();
      await setupConfig(t);

      const { code } = await t.mutation(api.links.create, {
        destinationUrl: "https://example.com",
        createdBy: "user1",
        password: "correct-password",
      });

      const valid = await t.query(api.links.checkPassword, {
        code,
        password: "correct-password",
      });
      expect(valid).toBe(true);
    });

    test("returns false for incorrect password", async () => {
      const t = initConvexTest();
      await setupConfig(t);

      const { code } = await t.mutation(api.links.create, {
        destinationUrl: "https://example.com",
        createdBy: "user1",
        password: "correct-password",
      });

      const valid = await t.query(api.links.checkPassword, {
        code,
        password: "wrong-password",
      });
      expect(valid).toBe(false);
    });

    test("returns true for link without password", async () => {
      const t = initConvexTest();
      await setupConfig(t);

      const { code } = await t.mutation(api.links.create, {
        destinationUrl: "https://example.com",
        createdBy: "user1",
      });

      const valid = await t.query(api.links.checkPassword, {
        code,
        password: "anything",
      });
      expect(valid).toBe(true);
    });

    test("returns false for non-existent link", async () => {
      const t = initConvexTest();

      const valid = await t.query(api.links.checkPassword, {
        code: "nonexistent",
        password: "anything",
      });
      expect(valid).toBe(false);
    });
  });
});
