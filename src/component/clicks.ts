import { v } from "convex/values";
import { mutation } from "./_generated/server.js";
import { hashIp, generateSalt, getTodayDateString } from "./utils.js";

/**
 * Record a click event for a link.
 *
 * This is called by the HTTP redirect handler.
 * It:
 * 1. Ensures the daily salt is current (lazy rotation)
 * 2. Hashes the IP with the daily salt for privacy
 * 3. Inserts the click record
 * 4. Increments the link's denormalized click count
 */
export const recordClick = mutation({
  args: {
    linkId: v.id("links"),
    code: v.string(),
    referrer: v.optional(v.string()),
    userAgent: v.optional(v.string()),
    ip: v.optional(v.string()),
    country: v.optional(v.string()),
    utmSource: v.optional(v.string()),
    utmMedium: v.optional(v.string()),
    utmCampaign: v.optional(v.string()),
    utmTerm: v.optional(v.string()),
    utmContent: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    // Get or rotate daily salt
    const config = await ctx.db.query("config").first();
    if (!config) {
      throw new Error("Configuration not initialized");
    }

    const today = getTodayDateString();
    let { dailySalt } = config;

    // Lazy daily salt rotation
    if (config.dailySaltDate !== today) {
      dailySalt = generateSalt();
      await ctx.db.patch(config._id, {
        dailySalt,
        dailySaltDate: today,
      });
    }

    // Hash IP if provided
    let ipHash: string | undefined;
    if (args.ip) {
      ipHash = await hashIp(args.ip, dailySalt);
    }

    // Truncate referrer and userAgent to prevent abuse (max 2048 chars)
    const referrer = args.referrer?.slice(0, 2048);
    const userAgent = args.userAgent?.slice(0, 1024);

    // Insert click record
    await ctx.db.insert("clicks", {
      linkId: args.linkId,
      code: args.code,
      timestamp: Date.now(),
      referrer,
      userAgent,
      ipHash,
      country: args.country?.slice(0, 10),
      utmSource: args.utmSource?.slice(0, 256),
      utmMedium: args.utmMedium?.slice(0, 256),
      utmCampaign: args.utmCampaign?.slice(0, 256),
      utmTerm: args.utmTerm?.slice(0, 256),
      utmContent: args.utmContent?.slice(0, 256),
    });

    // Increment click count on the link
    const link = await ctx.db.get(args.linkId);
    if (link) {
      await ctx.db.patch(args.linkId, {
        clickCount: link.clickCount + 1,
      });
    }

    return null;
  },
});
