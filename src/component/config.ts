import { v } from "convex/values";
import { mutation, query, internalQuery } from "./_generated/server.js";
import { generateSalt, getTodayDateString } from "./utils.js";
import { redirectTypeValidator, utmConfigValidator } from "./schema.js";

/**
 * Get the current configuration. Returns null if not yet initialized.
 * This is an internal query used by other component functions.
 */
export const getConfig = internalQuery({
  args: {},
  returns: v.union(
    v.null(),
    v.object({
      _id: v.id("config"),
      _creationTime: v.number(),
      defaultRedirectType: v.number(),
      defaultUtmConfig: v.string(),
      rateLimitPerMinute: v.number(),
      rateLimitEnabled: v.boolean(),
      dailySalt: v.string(),
      dailySaltDate: v.string(),
    }),
  ),
  handler: async (ctx) => {
    return await ctx.db.query("config").first();
  },
});

/**
 * Get the current configuration (public, for app-level access).
 * Returns null if not yet initialized.
 */
export const get = query({
  args: {},
  returns: v.union(
    v.null(),
    v.object({
      _id: v.id("config"),
      _creationTime: v.number(),
      defaultRedirectType: v.number(),
      defaultUtmConfig: v.string(),
      rateLimitPerMinute: v.number(),
      rateLimitEnabled: v.boolean(),
      // dailySalt and dailySaltDate are intentionally excluded from public API
    }),
  ),
  handler: async (ctx) => {
    const config = await ctx.db.query("config").first();
    if (!config) return null;
    return {
      _id: config._id,
      _creationTime: config._creationTime,
      defaultRedirectType: config.defaultRedirectType,
      defaultUtmConfig: config.defaultUtmConfig,
      rateLimitPerMinute: config.rateLimitPerMinute,
      rateLimitEnabled: config.rateLimitEnabled,
    };
  },
});

/**
 * Initialize the configuration with defaults. Idempotent: if config already
 * exists, this is a no-op.
 *
 * This should be called once when the component is first used.
 * The client class calls this automatically.
 */
export const init = mutation({
  args: {
    defaultRedirectType: v.optional(redirectTypeValidator),
    defaultUtmConfig: v.optional(utmConfigValidator),
    rateLimitPerMinute: v.optional(v.number()),
    rateLimitEnabled: v.optional(v.boolean()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const existing = await ctx.db.query("config").first();
    if (existing) return null;

    await ctx.db.insert("config", {
      defaultRedirectType: args.defaultRedirectType ?? 302,
      defaultUtmConfig: args.defaultUtmConfig ?? "passthrough",
      rateLimitPerMinute: args.rateLimitPerMinute ?? 60,
      rateLimitEnabled: args.rateLimitEnabled ?? true,
      dailySalt: generateSalt(),
      dailySaltDate: getTodayDateString(),
    });
    return null;
  },
});

/**
 * Update configuration values. Only the provided fields are updated.
 */
export const update = mutation({
  args: {
    defaultRedirectType: v.optional(redirectTypeValidator),
    defaultUtmConfig: v.optional(utmConfigValidator),
    rateLimitPerMinute: v.optional(v.number()),
    rateLimitEnabled: v.optional(v.boolean()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const config = await ctx.db.query("config").first();
    if (!config) {
      throw new Error("Configuration not initialized. Call init() first.");
    }

    const updates: Record<string, unknown> = {};
    if (args.defaultRedirectType !== undefined) {
      updates.defaultRedirectType = args.defaultRedirectType;
    }
    if (args.defaultUtmConfig !== undefined) {
      updates.defaultUtmConfig = args.defaultUtmConfig;
    }
    if (args.rateLimitPerMinute !== undefined) {
      if (args.rateLimitPerMinute < 1) {
        throw new Error("rateLimitPerMinute must be at least 1");
      }
      updates.rateLimitPerMinute = args.rateLimitPerMinute;
    }
    if (args.rateLimitEnabled !== undefined) {
      updates.rateLimitEnabled = args.rateLimitEnabled;
    }

    if (Object.keys(updates).length > 0) {
      await ctx.db.patch(config._id, updates);
    }
    return null;
  },
});
