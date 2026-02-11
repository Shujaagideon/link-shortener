/**
 * Client API for the @convex-dev/link-shortener component.
 *
 * This module provides:
 * - `LinkShortener` class: A stateful client for interacting with the component
 * - `registerRoutes()`: Mount the redirect HTTP handler in your app's http.ts
 * - `exposeApi()`: Generate re-exportable Convex functions for React clients
 */

import {
  mutationGeneric,
  queryGeneric,
} from "convex/server";
import type {
  Auth,
  GenericDataModel,
  GenericMutationCtx,
  GenericQueryCtx,
  HttpRouter,
} from "convex/server";
import { v } from "convex/values";
import type { ComponentApi } from "../component/_generated/component.js";
import { createRedirectHandler } from "../component/redirect.js";
import {
  linkMetadataValidator,
  redirectTypeValidator,
  utmConfigValidator,
} from "../component/schema.js";

// Re-export types for consumers
export type { ComponentApi };
export { linkMetadataValidator };

/**
 * Minimal context types for methods that only need specific capabilities.
 */
type QueryCtx = Pick<GenericQueryCtx<GenericDataModel>, "runQuery">;
type MutationCtx = Pick<
  GenericMutationCtx<GenericDataModel>,
  "runQuery" | "runMutation"
>;

/**
 * Configuration options for the LinkShortener client.
 */
export interface LinkShortenerOptions {
  /** Default redirect type: 301 (permanent) or 302 (temporary). Default: 302 */
  defaultRedirectType?: 301 | 302;
  /** Default UTM handling: "capture", "strip", or "passthrough". Default: "passthrough" */
  defaultUtmConfig?: "capture" | "strip" | "passthrough";
  /** Maximum link creations per user per minute. Default: 60 */
  rateLimitPerMinute?: number;
  /** Whether rate limiting is enabled. Default: true */
  rateLimitEnabled?: boolean;
}

/**
 * Main client class for the link shortener component.
 *
 * Usage:
 * ```ts
 * import { LinkShortener } from "@convex-dev/link-shortener";
 * import { components } from "./_generated/api";
 *
 * const linkShortener = new LinkShortener(components.linkShortener, {
 *   defaultRedirectType: 302,
 *   rateLimitEnabled: true,
 * });
 * ```
 */
export class LinkShortener {
  public readonly options: LinkShortenerOptions;

  constructor(
    public component: ComponentApi,
    options?: LinkShortenerOptions,
  ) {
    this.options = {
      defaultRedirectType: 302,
      defaultUtmConfig: "passthrough",
      rateLimitPerMinute: 60,
      rateLimitEnabled: true,
      ...options,
    };
  }

  // ─── Configuration ──────────────────────────────────────────────────

  /**
   * Initialize the component configuration. Idempotent.
   * Call this once when setting up the component.
   */
  async initConfig(ctx: MutationCtx) {
    return ctx.runMutation(this.component.config.init, {
      defaultRedirectType: this.options.defaultRedirectType,
      defaultUtmConfig: this.options.defaultUtmConfig,
      rateLimitPerMinute: this.options.rateLimitPerMinute,
      rateLimitEnabled: this.options.rateLimitEnabled,
    });
  }

  /**
   * Update configuration values.
   */
  async updateConfig(
    ctx: MutationCtx,
    args: {
      defaultRedirectType?: 301 | 302;
      defaultUtmConfig?: "capture" | "strip" | "passthrough";
      rateLimitPerMinute?: number;
      rateLimitEnabled?: boolean;
    },
  ) {
    return ctx.runMutation(this.component.config.update, args);
  }

  /**
   * Get current configuration.
   */
  async getConfig(ctx: QueryCtx) {
    return ctx.runQuery(this.component.config.get);
  }

  // ─── Link CRUD ──────────────────────────────────────────────────────

  /**
   * Create a new short link.
   */
  async createLink(
    ctx: MutationCtx,
    args: {
      destinationUrl: string;
      createdBy: string;
      code?: string;
      redirectType?: 301 | 302;
      expiresAt?: number;
      password?: string;
      utmConfig?: "capture" | "strip" | "passthrough";
      metadata?: { title?: string; tags?: string[] };
    },
  ) {
    return ctx.runMutation(this.component.links.create, args);
  }

  /**
   * Update an existing link.
   */
  async updateLink(
    ctx: MutationCtx,
    args: {
      code: string;
      createdBy: string;
      destinationUrl?: string;
      redirectType?: 301 | 302;
      expiresAt?: number | null;
      password?: string | null;
      utmConfig?: "capture" | "strip" | "passthrough";
      metadata?: { title?: string; tags?: string[] };
    },
  ) {
    return ctx.runMutation(this.component.links.update, args);
  }

  /**
   * Revoke a link (soft delete).
   */
  async revokeLink(
    ctx: MutationCtx,
    args: { code: string; createdBy: string },
  ) {
    return ctx.runMutation(this.component.links.revoke, args);
  }

  /**
   * Permanently delete a link and all associated clicks.
   */
  async deleteLink(
    ctx: MutationCtx,
    args: { code: string; createdBy: string },
  ) {
    return ctx.runMutation(this.component.links.hardDelete, args);
  }

  /**
   * Resolve a short code to its destination URL.
   */
  async resolveLink(ctx: QueryCtx, args: { code: string }) {
    return ctx.runQuery(this.component.links.resolve, args);
  }

  /**
   * Get full details for a link by code.
   */
  async getLink(ctx: QueryCtx, args: { code: string }) {
    return ctx.runQuery(this.component.links.get, args);
  }

  /**
   * List all links for a user.
   */
  async listLinks(ctx: QueryCtx, args: { createdBy: string; limit?: number }) {
    return ctx.runQuery(this.component.links.listByUser, args);
  }

  /**
   * Check a password for a password-protected link.
   */
  async checkPassword(ctx: QueryCtx, args: { code: string; password: string }) {
    return ctx.runQuery(this.component.links.checkPassword, args);
  }

  // ─── Analytics ──────────────────────────────────────────────────────

  /**
   * Get click counts over time for a link.
   */
  async getClicksOverTime(
    ctx: QueryCtx,
    args: {
      code: string;
      startTime?: number;
      endTime?: number;
      granularity?: string;
    },
  ) {
    return ctx.runQuery(this.component.analytics.clicksOverTime, args);
  }

  /**
   * Get top referrers for a link.
   */
  async getTopReferrers(
    ctx: QueryCtx,
    args: {
      code: string;
      limit?: number;
      startTime?: number;
      endTime?: number;
    },
  ) {
    return ctx.runQuery(this.component.analytics.topReferrers, args);
  }

  /**
   * Get geographic breakdown for a link.
   */
  async getGeoBreakdown(
    ctx: QueryCtx,
    args: { code: string; startTime?: number; endTime?: number },
  ) {
    return ctx.runQuery(this.component.analytics.geoBreakdown, args);
  }

  /**
   * Get summary stats for a link.
   */
  async getLinkStats(ctx: QueryCtx, args: { code: string }) {
    return ctx.runQuery(this.component.analytics.linkStats, args);
  }

  // ─── HTTP Routes ────────────────────────────────────────────────────

  /**
   * Register redirect routes on an HTTP router.
   *
   * Usage in your app's `convex/http.ts`:
   * ```ts
   * const linkShortener = new LinkShortener(components.linkShortener);
   * linkShortener.registerRoutes(http, { pathPrefix: "/r/" });
   * ```
   *
   * For custom domain setups where you want the short code at the root:
   * ```ts
   * linkShortener.registerRoutes(http, { pathPrefix: "/" });
   * ```
   */
  registerRoutes(http: HttpRouter, options?: { pathPrefix?: string }) {
    const pathPrefix = options?.pathPrefix ?? "/r/";

    http.route({
      pathPrefix,
      method: "GET",
      handler: createRedirectHandler(this.component, pathPrefix),
    });
  }
}

/**
 * Generate re-exportable Convex functions that can be called from React clients.
 *
 * Usage:
 * ```ts
 * // convex/links.ts
 * import { LinkShortener } from "@convex-dev/link-shortener";
 * import { components } from "./_generated/api";
 *
 * export const {
 *   createLink, getLink, listMyLinks, revokeLink, updateLink, deleteLink,
 *   getLinkStats, getClicksOverTime, getTopReferrers, getGeoBreakdown,
 *   checkPassword, initConfig,
 * } = exposeApi(components.linkShortener, {
 *   auth: async (ctx) => {
 *     const identity = await ctx.auth.getUserIdentity();
 *     if (!identity) throw new Error("Not authenticated");
 *     return identity.subject;
 *   },
 * });
 * ```
 */
export function exposeApi(
  component: ComponentApi,
  options: {
    /**
     * Authentication function. Must return a userId string.
     * Throw an error to reject unauthenticated requests.
     */
    auth: (ctx: { auth: Auth }, operation: "read" | "write") => Promise<string>;
    /** Default options for config initialization */
    configOptions?: LinkShortenerOptions;
  },
) {
  async function assertOwnership(
    ctx: Pick<GenericQueryCtx<GenericDataModel>, "runQuery">,
    userId: string,
    code: string,
  ) {
    const link = await ctx.runQuery(component.links.get, { code });
    if (!link || link.createdBy !== userId) {
      throw new Error("Link not found");
    }
    return link;
  }

  return {
    // ─── Config ─────────────────────────────────────────────────────
    initConfig: mutationGeneric({
      args: {},
      handler: async (ctx) => {
        await options.auth(ctx, "write");
        return ctx.runMutation(component.config.init, {
          defaultRedirectType: options.configOptions?.defaultRedirectType,
          defaultUtmConfig: options.configOptions?.defaultUtmConfig,
          rateLimitPerMinute: options.configOptions?.rateLimitPerMinute,
          rateLimitEnabled: options.configOptions?.rateLimitEnabled,
        });
      },
    }),

    getConfig: queryGeneric({
      args: {},
      handler: async (ctx) => {
        await options.auth(ctx, "read");
        return ctx.runQuery(component.config.get);
      },
    }),

    // ─── Link CRUD ──────────────────────────────────────────────────
    createLink: mutationGeneric({
      args: {
        destinationUrl: v.string(),
        code: v.optional(v.string()),
        redirectType: v.optional(redirectTypeValidator),
        expiresAt: v.optional(v.number()),
        password: v.optional(v.string()),
        utmConfig: v.optional(utmConfigValidator),
        metadata: v.optional(linkMetadataValidator),
      },
      handler: async (ctx, args) => {
        const userId = await options.auth(ctx, "write");
        return ctx.runMutation(component.links.create, {
          ...args,
          createdBy: userId,
        });
      },
    }),

    updateLink: mutationGeneric({
      args: {
        code: v.string(),
        destinationUrl: v.optional(v.string()),
        redirectType: v.optional(redirectTypeValidator),
        expiresAt: v.optional(v.union(v.number(), v.null())),
        password: v.optional(v.union(v.string(), v.null())),
        utmConfig: v.optional(utmConfigValidator),
        metadata: v.optional(linkMetadataValidator),
      },
      handler: async (ctx, args) => {
        const userId = await options.auth(ctx, "write");
        return ctx.runMutation(component.links.update, {
          ...args,
          createdBy: userId,
        });
      },
    }),

    revokeLink: mutationGeneric({
      args: { code: v.string() },
      handler: async (ctx, args) => {
        const userId = await options.auth(ctx, "write");
        return ctx.runMutation(component.links.revoke, {
          code: args.code,
          createdBy: userId,
        });
      },
    }),

    deleteLink: mutationGeneric({
      args: { code: v.string() },
      handler: async (ctx, args) => {
        const userId = await options.auth(ctx, "write");
        return ctx.runMutation(component.links.hardDelete, {
          code: args.code,
          createdBy: userId,
        });
      },
    }),

    getLink: queryGeneric({
      args: { code: v.string() },
      handler: async (ctx, args) => {
        const userId = await options.auth(ctx, "read");
        const link = await ctx.runQuery(component.links.get, args);
        if (!link || link.createdBy !== userId) {
          return null;
        }
        return link;
      },
    }),

    listMyLinks: queryGeneric({
      args: { limit: v.optional(v.number()) },
      handler: async (ctx, args) => {
        const userId = await options.auth(ctx, "read");
        return ctx.runQuery(component.links.listByUser, {
          createdBy: userId,
          limit: args.limit,
        });
      },
    }),

    checkPassword: queryGeneric({
      args: { code: v.string(), password: v.string() },
      handler: async (ctx, args) => {
        // No auth required for password check (the password IS the auth)
        return ctx.runQuery(component.links.checkPassword, args);
      },
    }),

    // ─── Analytics ──────────────────────────────────────────────────
    getLinkStats: queryGeneric({
      args: { code: v.string() },
      handler: async (ctx, args) => {
        const userId = await options.auth(ctx, "read");
        await assertOwnership(ctx, userId, args.code);
        return ctx.runQuery(component.analytics.linkStats, args);
      },
    }),

    getClicksOverTime: queryGeneric({
      args: {
        code: v.string(),
        startTime: v.optional(v.number()),
        endTime: v.optional(v.number()),
        granularity: v.optional(v.string()),
      },
      handler: async (ctx, args) => {
        const userId = await options.auth(ctx, "read");
        await assertOwnership(ctx, userId, args.code);
        return ctx.runQuery(component.analytics.clicksOverTime, args);
      },
    }),

    getTopReferrers: queryGeneric({
      args: {
        code: v.string(),
        limit: v.optional(v.number()),
        startTime: v.optional(v.number()),
        endTime: v.optional(v.number()),
      },
      handler: async (ctx, args) => {
        const userId = await options.auth(ctx, "read");
        await assertOwnership(ctx, userId, args.code);
        return ctx.runQuery(component.analytics.topReferrers, args);
      },
    }),

    getGeoBreakdown: queryGeneric({
      args: {
        code: v.string(),
        startTime: v.optional(v.number()),
        endTime: v.optional(v.number()),
      },
      handler: async (ctx, args) => {
        const userId = await options.auth(ctx, "read");
        await assertOwnership(ctx, userId, args.code);
        return ctx.runQuery(component.analytics.geoBreakdown, args);
      },
    }),
  };
}

/**
 * Register redirect HTTP routes using functional style (alternative to class).
 *
 * Usage:
 * ```ts
 * import { registerRoutes } from "@convex-dev/link-shortener";
 * import { components } from "./_generated/api";
 *
 * registerRoutes(http, components.linkShortener, { pathPrefix: "/r/" });
 * ```
 */
export function registerRoutes(
  http: HttpRouter,
  component: ComponentApi,
  options?: { pathPrefix?: string },
) {
  const pathPrefix = options?.pathPrefix ?? "/r/";

  http.route({
    pathPrefix,
    method: "GET",
    handler: createRedirectHandler(component, pathPrefix),
  });
}

// Note: This module contains Convex backend code (queries, mutations).
// It should be imported in your Convex functions directory, not in
// browser/React code. Use the functions re-exported via exposeApi()
// from your convex/ directory instead.

