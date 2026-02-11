import { components } from "./_generated/api.js";
import { exposeApi } from "@the_shujaa/link-shortener";

export const {
  createLink,
  getLink,
  listMyLinks,
  revokeLink,
  updateLink,
  deleteLink,
  getLinkStats,
  getClicksOverTime,
  getTopReferrers,
  getGeoBreakdown,
  checkPassword,
  initConfig,
  getConfig,
} = exposeApi(components.linkShortener, {
  auth: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");
    return identity.subject;
  },
  configOptions: {
    defaultRedirectType: 302,
    defaultUtmConfig: "passthrough",
    rateLimitPerMinute: 60,
    rateLimitEnabled: true,
  },
});

