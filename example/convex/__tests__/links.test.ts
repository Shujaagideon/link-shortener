import { describe, expect, test } from "vitest";
import { initConvexTest } from "../setup.test";
import { api } from "../_generated/api";

describe("example app links", () => {
  test("initConfig and createLink flow", async () => {
    const t = initConvexTest().withIdentity({ subject: "user1" });

    // Initialize config
    await t.mutation(api.links.initConfig, {});

    // Create a link
    const result = await t.mutation(api.links.createLink, {
      destinationUrl: "https://example.com",
    });

    expect(result.code).toBeDefined();
    expect(result.code).toHaveLength(7);
  });

  test("createLink with custom code", async () => {
    const t = initConvexTest().withIdentity({ subject: "user1" });
    await t.mutation(api.links.initConfig, {});

    const result = await t.mutation(api.links.createLink, {
      destinationUrl: "https://example.com",
      code: "my-custom",
    });

    expect(result.code).toBe("my-custom");
  });

  test("full CRUD lifecycle", async () => {
    const t = initConvexTest().withIdentity({ subject: "user1" });
    await t.mutation(api.links.initConfig, {});

    // Create
    const { code } = await t.mutation(api.links.createLink, {
      destinationUrl: "https://example.com",
      code: "lifecycle-test",
    });

    // Read
    const link = await t.query(api.links.getLink, { code });
    expect(link).not.toBeNull();
    expect(link!.destinationUrl).toBe("https://example.com/");

    // Update
    await t.mutation(api.links.updateLink, {
      code,
      destinationUrl: "https://updated.com",
    });

    const updated = await t.query(api.links.getLink, { code });
    expect(updated!.destinationUrl).toBe("https://updated.com/");

    // Revoke
    await t.mutation(api.links.revokeLink, { code });

    const revoked = await t.query(api.links.getLink, { code });
    expect(revoked!.isActive).toBe(false);
  });

  test("listMyLinks returns user links", async () => {
    const t = initConvexTest().withIdentity({ subject: "user1" });
    await t.mutation(api.links.initConfig, {});

    await t.mutation(api.links.createLink, {
      destinationUrl: "https://example1.com",
    });
    await t.mutation(api.links.createLink, {
      destinationUrl: "https://example2.com",
    });

    const links = await t.query(api.links.listMyLinks, {});
    expect(links).toHaveLength(2);
  });

  test("password-protected link flow", async () => {
    const t = initConvexTest().withIdentity({ subject: "user1" });
    await t.mutation(api.links.initConfig, {});

    const { code } = await t.mutation(api.links.createLink, {
      destinationUrl: "https://secret.com",
      password: "my-password",
    });

    // Check correct password
    const valid = await t.query(api.links.checkPassword, {
      code,
      password: "my-password",
    });
    expect(valid).toBe(true);

    // Check wrong password
    const invalid = await t.query(api.links.checkPassword, {
      code,
      password: "wrong",
    });
    expect(invalid).toBe(false);
  });

  test("getConfig returns configuration", async () => {
    const t = initConvexTest().withIdentity({ subject: "user1" });
    await t.mutation(api.links.initConfig, {});

    const config = await t.query(api.links.getConfig, {});
    expect(config).not.toBeNull();
    expect(config!.defaultRedirectType).toBe(302);
    expect(config!.rateLimitEnabled).toBe(true);
  });

  test("delete link permanently", async () => {
    const t = initConvexTest().withIdentity({ subject: "user1" });
    await t.mutation(api.links.initConfig, {});

    const { code } = await t.mutation(api.links.createLink, {
      destinationUrl: "https://delete-me.com",
    });

    await t.mutation(api.links.deleteLink, { code });

    const link = await t.query(api.links.getLink, { code });
    expect(link).toBeNull();
  });
});
