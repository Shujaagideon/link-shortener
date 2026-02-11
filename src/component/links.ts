import { v } from "convex/values";
import {
  mutation,
  query,
  internalMutation,
  internalQuery,
} from "./_generated/server.js";
import type { MutationCtx } from "./_generated/server.js";
import schema, {
  linkMetadataValidator,
  redirectTypeValidator,
  utmConfigValidator,
} from "./schema.js";
import {
  generateCode,
  validateCode,
  validateUrl,
  hashPassword,
  verifyPassword,
  generateSalt,
} from "./utils.js";

// Validators for return types
const linkDoc = schema.tables.links.validator.extend({
  _id: v.id("links"),
  _creationTime: v.number(),
});

const publicLinkDoc = v.object({
  _id: v.id("links"),
  _creationTime: v.number(),
  code: v.string(),
  destinationUrl: v.string(),
  createdBy: v.string(),
  isActive: v.boolean(),
  redirectType: redirectTypeValidator,
  expiresAt: v.optional(v.number()),
  hasPassword: v.boolean(),
  utmConfig: v.optional(utmConfigValidator),
  clickCount: v.number(),
  metadata: v.optional(linkMetadataValidator),
});

/**
 * Helper: ensure config is initialized. Returns config or throws.
 */
async function ensureConfig(ctx: MutationCtx) {
  const config = await ctx.db.query("config").first();
  if (!config) {
    throw new Error(
      "Link shortener not initialized. Call config.init() first.",
    );
  }
  return config;
}

/**
 * Check and enforce rate limit for a user. Throws if limit exceeded.
 */
async function checkRateLimit(
  ctx: MutationCtx,
  userId: string,
  config: { rateLimitEnabled: boolean; rateLimitPerMinute: number },
) {
  if (!config.rateLimitEnabled) return;

  const now = Date.now();
  const windowMs = 60_000; // 1 minute window

  // Opportunistic cleanup to prevent unbounded growth of stale user windows.
  const staleRows = await ctx.db.query("rateLimits").take(50);
  for (const row of staleRows) {
    if (now - row.windowStart > 24 * 60 * 60 * 1000) {
      await ctx.db.delete(row._id);
    }
  }

  const existing = await ctx.db
    .query("rateLimits")
    .withIndex("by_userId", (q) => q.eq("userId", userId))
    .first();

  if (!existing) {
    await ctx.db.insert("rateLimits", {
      userId,
      windowStart: now,
      count: 1,
    });
    return;
  }

  // If window expired, reset
  if (now - existing.windowStart > windowMs) {
    await ctx.db.patch(existing._id, {
      windowStart: now,
      count: 1,
    });
    return;
  }

  // Within window - check limit
  if (existing.count >= config.rateLimitPerMinute) {
    throw new Error(
      `Rate limit exceeded. Maximum ${config.rateLimitPerMinute} links per minute.`,
    );
  }

  // Increment counter
  await ctx.db.patch(existing._id, {
    count: existing.count + 1,
  });
}

/**
 * Create a new short link.
 *
 * - Pass `code` to specify a custom short code, or omit for auto-generation.
 * - `password` will be hashed before storage (never stored in plaintext).
 * - `expiresAt` is a Unix millisecond timestamp for optional expiration.
 * - Rate limiting is enforced if enabled in config.
 */
export const create = mutation({
  args: {
    destinationUrl: v.string(),
    createdBy: v.string(),
    code: v.optional(v.string()),
    redirectType: v.optional(redirectTypeValidator),
    expiresAt: v.optional(v.number()),
    password: v.optional(v.string()),
    utmConfig: v.optional(utmConfigValidator),
    metadata: v.optional(linkMetadataValidator),
  },
  returns: v.object({
    code: v.string(),
    linkId: v.id("links"),
  }),
  handler: async (ctx, args) => {
    const config = await ensureConfig(ctx);

    // Rate limit check
    await checkRateLimit(ctx, args.createdBy, config);

    // Validate destination URL
    const urlResult = validateUrl(args.destinationUrl);
    if (!urlResult.valid) {
      throw new Error(`Invalid destination URL: ${urlResult.error}`);
    }

    const redirectType = args.redirectType ?? config.defaultRedirectType;
    const utmConfig = args.utmConfig ?? config.defaultUtmConfig;

    // Validate expiration if provided
    if (args.expiresAt !== undefined && args.expiresAt <= Date.now()) {
      throw new Error("expiresAt must be in the future");
    }

    // Generate or validate short code
    let code: string;
    if (args.code) {
      const codeResult = validateCode(args.code);
      if (!codeResult.valid) {
        throw new Error(`Invalid code: ${codeResult.error}`);
      }
      code = args.code;
    } else {
      // Auto-generate with collision detection (up to 5 attempts)
      code = generateCode();
      let attempts = 0;
      while (attempts < 5) {
        const existing = await ctx.db
          .query("links")
          .withIndex("by_code", (q) => q.eq("code", code))
          .first();
        if (!existing) break;
        code = generateCode();
        attempts++;
      }
      if (attempts >= 5) {
        throw new Error(
          "Failed to generate a unique code after 5 attempts. Please try again.",
        );
      }
    }

    // Check uniqueness for custom codes
    if (args.code) {
      const existing = await ctx.db
        .query("links")
        .withIndex("by_code", (q) => q.eq("code", code))
        .first();
      if (existing) {
        throw new Error(`Code "${code}" is already in use`);
      }
    }

    // Hash password if provided
    let passwordHash: string | undefined;
    let passwordSalt: string | undefined;
    if (args.password) {
      if (args.password.length < 1) {
        throw new Error("Password cannot be empty");
      }
      passwordSalt = generateSalt();
      passwordHash = await hashPassword(args.password, passwordSalt);
    }

    const linkId = await ctx.db.insert("links", {
      code,
      destinationUrl: urlResult.normalizedUrl!,
      createdBy: args.createdBy,
      isActive: true,
      redirectType,
      expiresAt: args.expiresAt,
      passwordHash,
      passwordSalt,
      utmConfig,
      clickCount: 0,
      metadata: args.metadata,
    });

    return { code, linkId };
  },
});

/**
 * Update the destination URL for an existing link.
 * Only the original creator can update a link.
 */
export const update = mutation({
  args: {
    code: v.string(),
    createdBy: v.string(),
    destinationUrl: v.optional(v.string()),
    redirectType: v.optional(redirectTypeValidator),
    expiresAt: v.optional(v.union(v.number(), v.null())),
    password: v.optional(v.union(v.string(), v.null())),
    utmConfig: v.optional(utmConfigValidator),
    metadata: v.optional(linkMetadataValidator),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const link = await ctx.db
      .query("links")
      .withIndex("by_code", (q) => q.eq("code", args.code))
      .first();

    if (!link) {
      throw new Error(`Link with code "${args.code}" not found`);
    }
    if (link.createdBy !== args.createdBy) {
      throw new Error("Not authorized to update this link");
    }

    const updates: Record<string, unknown> = {};

    if (args.destinationUrl !== undefined) {
      const urlResult = validateUrl(args.destinationUrl);
      if (!urlResult.valid) {
        throw new Error(`Invalid destination URL: ${urlResult.error}`);
      }
      updates.destinationUrl = urlResult.normalizedUrl!;
    }

    if (args.redirectType !== undefined) {
      updates.redirectType = args.redirectType;
    }

    if (args.expiresAt !== undefined) {
      if (args.expiresAt !== null && args.expiresAt <= Date.now()) {
        throw new Error("expiresAt must be in the future");
      }
      updates.expiresAt = args.expiresAt ?? undefined;
    }

    if (args.password !== undefined) {
      if (args.password === null) {
        // Remove password
        updates.passwordHash = undefined;
        updates.passwordSalt = undefined;
      } else {
        if (args.password.length < 1) {
          throw new Error("Password cannot be empty");
        }
        const salt = generateSalt();
        updates.passwordSalt = salt;
        updates.passwordHash = await hashPassword(args.password, salt);
      }
    }

    if (args.utmConfig !== undefined) {
      updates.utmConfig = args.utmConfig;
    }

    if (args.metadata !== undefined) {
      updates.metadata = args.metadata;
    }

    if (Object.keys(updates).length > 0) {
      await ctx.db.patch(link._id, updates);
    }
    return null;
  },
});

/**
 * Revoke a link (soft delete). Sets isActive to false.
 * The link record is preserved for analytics but will no longer redirect.
 */
export const revoke = mutation({
  args: {
    code: v.string(),
    createdBy: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const link = await ctx.db
      .query("links")
      .withIndex("by_code", (q) => q.eq("code", args.code))
      .first();

    if (!link) {
      throw new Error(`Link with code "${args.code}" not found`);
    }
    if (link.createdBy !== args.createdBy) {
      throw new Error("Not authorized to revoke this link");
    }

    await ctx.db.patch(link._id, { isActive: false });
    return null;
  },
});

/**
 * Permanently delete a link and all associated click records.
 * This is irreversible.
 */
export const hardDelete = mutation({
  args: {
    code: v.string(),
    createdBy: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const link = await ctx.db
      .query("links")
      .withIndex("by_code", (q) => q.eq("code", args.code))
      .first();

    if (!link) {
      throw new Error(`Link with code "${args.code}" not found`);
    }
    if (link.createdBy !== args.createdBy) {
      throw new Error("Not authorized to delete this link");
    }

    // Delete associated clicks in batches to avoid unbounded memory usage.
    while (true) {
      const clicks = await ctx.db
        .query("clicks")
        .withIndex("by_linkId", (q) => q.eq("linkId", link._id))
        .take(256);
      if (clicks.length === 0) break;
      for (const click of clicks) {
        await ctx.db.delete(click._id);
      }
    }

    // Delete the link itself
    await ctx.db.delete(link._id);
    return null;
  },
});

/**
 * Resolve a short code to its destination URL.
 * Returns null if the link doesn't exist, is revoked, or has expired.
 * This is the primary lookup used by the redirect handler.
 */
export const resolve = query({
  args: {
    code: v.string(),
  },
  returns: v.union(
    v.null(),
    v.object({
      linkId: v.id("links"),
      destinationUrl: v.string(),
      redirectType: v.number(),
      isPasswordProtected: v.boolean(),
      utmConfig: v.optional(v.string()),
    }),
  ),
  handler: async (ctx, args) => {
    const link = await ctx.db
      .query("links")
      .withIndex("by_code", (q) => q.eq("code", args.code))
      .first();

    if (!link) return null;
    if (!link.isActive) return null;

    // Check expiration (lazy expiration)
    if (link.expiresAt && link.expiresAt <= Date.now()) {
      return null;
    }

    return {
      linkId: link._id,
      destinationUrl: link.destinationUrl,
      redirectType: link.redirectType,
      isPasswordProtected: !!link.passwordHash,
      utmConfig: link.utmConfig,
    };
  },
});

/**
 * Get full link details by code. Exposes a public view (no password hash).
 */
export const get = query({
  args: {
    code: v.string(),
  },
  returns: v.union(v.null(), publicLinkDoc),
  handler: async (ctx, args) => {
    const link = await ctx.db
      .query("links")
      .withIndex("by_code", (q) => q.eq("code", args.code))
      .first();

    if (!link) return null;

    return {
      _id: link._id,
      _creationTime: link._creationTime,
      code: link.code,
      destinationUrl: link.destinationUrl,
      createdBy: link.createdBy,
      isActive: link.isActive,
      redirectType: link.redirectType,
      expiresAt: link.expiresAt,
      hasPassword: !!link.passwordHash,
      utmConfig: link.utmConfig,
      clickCount: link.clickCount,
      metadata: link.metadata,
    };
  },
});

/**
 * List all links for a specific user, ordered by creation time (newest first).
 */
export const listByUser = query({
  args: {
    createdBy: v.string(),
    limit: v.optional(v.number()),
  },
  returns: v.array(publicLinkDoc),
  handler: async (ctx, args) => {
    const links = await ctx.db
      .query("links")
      .withIndex("by_createdBy", (q) => q.eq("createdBy", args.createdBy))
      .order("desc")
      .take(args.limit ?? 100);

    return links.map((link) => ({
      _id: link._id,
      _creationTime: link._creationTime,
      code: link.code,
      destinationUrl: link.destinationUrl,
      createdBy: link.createdBy,
      isActive: link.isActive,
      redirectType: link.redirectType,
      expiresAt: link.expiresAt,
      hasPassword: !!link.passwordHash,
      utmConfig: link.utmConfig,
      clickCount: link.clickCount,
      metadata: link.metadata,
    }));
  },
});

/**
 * Verify a password for a password-protected link.
 * Returns true if the password matches, false otherwise.
 */
export const checkPassword = query({
  args: {
    code: v.string(),
    password: v.string(),
  },
  returns: v.boolean(),
  handler: async (ctx, args) => {
    const link = await ctx.db
      .query("links")
      .withIndex("by_code", (q) => q.eq("code", args.code))
      .first();

    if (!link) return false;
    if (!link.passwordHash || !link.passwordSalt) return true; // No password set

    return verifyPassword(args.password, link.passwordSalt, link.passwordHash);
  },
});

/**
 * Internal: get the raw link document (including password fields).
 * Used by the redirect handler to verify passwords.
 */
export const getInternal = internalQuery({
  args: {
    code: v.string(),
  },
  returns: v.union(v.null(), linkDoc),
  handler: async (ctx, args) => {
    return await ctx.db
      .query("links")
      .withIndex("by_code", (q) => q.eq("code", args.code))
      .first();
  },
});

/**
 * Internal: increment click count on a link.
 */
export const incrementClickCount = internalMutation({
  args: {
    linkId: v.id("links"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const link = await ctx.db.get(args.linkId);
    if (link) {
      await ctx.db.patch(args.linkId, {
        clickCount: link.clickCount + 1,
      });
    }
    return null;
  },
});
