import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

/**
 * UTM configuration modes:
 * - "capture": Extract UTM params from destination URL and store them in click records
 * - "strip": Remove UTM params from the destination URL before redirecting
 * - "passthrough": Leave UTM params intact on the destination URL (default)
 */
export const utmConfigValidator = v.union(
  v.literal("capture"),
  v.literal("strip"),
  v.literal("passthrough"),
);

/**
 * Redirect type: 301 (permanent) or 302 (temporary).
 * 301 is cached by browsers and search engines - use for permanent redirects.
 * 302 is not cached - use when the destination may change.
 */
export const redirectTypeValidator = v.union(v.literal(301), v.literal(302));

export const linkMetadataValidator = v.object({
  title: v.optional(v.string()),
  tags: v.optional(v.array(v.string())),
});

export default defineSchema({
  /**
   * Short links table. Each record represents a shortened URL.
   * The `code` field is the unique short code used in the URL path.
   */
  links: defineTable({
    code: v.string(),
    destinationUrl: v.string(),
    createdBy: v.string(),
    isActive: v.boolean(),
    redirectType: redirectTypeValidator,
    expiresAt: v.optional(v.number()),
    passwordHash: v.optional(v.string()),
    passwordSalt: v.optional(v.string()),
    utmConfig: v.optional(utmConfigValidator),
    clickCount: v.number(),
    metadata: v.optional(linkMetadataValidator),
  })
    .index("by_code", ["code"])
    .index("by_createdBy", ["createdBy"])
    .index("by_active_expiresAt", ["isActive", "expiresAt"]),

  /**
   * Click tracking table. Each record represents a single redirect/click event.
   * Sensitive data (IP) is hashed with a daily rotating salt for privacy.
   */
  clicks: defineTable({
    linkId: v.id("links"),
    code: v.string(),
    timestamp: v.number(),
    referrer: v.optional(v.string()),
    userAgent: v.optional(v.string()),
    ipHash: v.optional(v.string()),
    country: v.optional(v.string()),
    utmSource: v.optional(v.string()),
    utmMedium: v.optional(v.string()),
    utmCampaign: v.optional(v.string()),
    utmTerm: v.optional(v.string()),
    utmContent: v.optional(v.string()),
  })
    .index("by_linkId", ["linkId"])
    .index("by_code_timestamp", ["code", "timestamp"])
    .index("by_code_referrer", ["code", "referrer"])
    .index("by_code_country", ["code", "country"]),

  /**
   * Singleton configuration table. Contains global defaults and
   * the daily rotating salt used for IP hashing.
   */
  config: defineTable({
    defaultRedirectType: redirectTypeValidator,
    defaultUtmConfig: utmConfigValidator,
    rateLimitPerMinute: v.number(),
    rateLimitEnabled: v.boolean(),
    dailySalt: v.string(),
    dailySaltDate: v.string(),
  }),

  /**
   * Rate limiting table. Tracks link creation requests per user
   * within a sliding time window.
   */
  rateLimits: defineTable({
    userId: v.string(),
    windowStart: v.number(),
    count: v.number(),
  }).index("by_userId", ["userId"]),
});
