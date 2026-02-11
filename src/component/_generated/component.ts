/* eslint-disable */
/**
 * Generated `ComponentApi` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type { FunctionReference } from "convex/server";

/**
 * A utility for referencing a Convex component's exposed API.
 *
 * Useful when expecting a parameter like `components.myComponent`.
 * Usage:
 * ```ts
 * async function myFunction(ctx: QueryCtx, component: ComponentApi) {
 *   return ctx.runQuery(component.someFile.someQuery, { ...args });
 * }
 * ```
 */
export type ComponentApi<Name extends string | undefined = string | undefined> =
  {
    analytics: {
      clicksOverTime: FunctionReference<
        "query",
        "internal",
        {
          code: string;
          endTime?: number;
          granularity?: string;
          startTime?: number;
        },
        Array<{ count: number; timestamp: number }>,
        Name
      >;
      geoBreakdown: FunctionReference<
        "query",
        "internal",
        { code: string; endTime?: number; startTime?: number },
        Array<{ count: number; country: string }>,
        Name
      >;
      linkStats: FunctionReference<
        "query",
        "internal",
        { code: string },
        {
          lastClickAt: null | number;
          topCountry: null | string;
          topReferrer: null | string;
          totalClicks: number;
          uniqueVisitors: number;
        },
        Name
      >;
      topReferrers: FunctionReference<
        "query",
        "internal",
        { code: string; endTime?: number; limit?: number; startTime?: number },
        Array<{ count: number; referrer: string }>,
        Name
      >;
    };
    clicks: {
      recordClick: FunctionReference<
        "mutation",
        "internal",
        {
          code: string;
          country?: string;
          ip?: string;
          linkId: string;
          referrer?: string;
          userAgent?: string;
          utmCampaign?: string;
          utmContent?: string;
          utmMedium?: string;
          utmSource?: string;
          utmTerm?: string;
        },
        null,
        Name
      >;
    };
    config: {
      get: FunctionReference<
        "query",
        "internal",
        {},
        null | {
          _creationTime: number;
          _id: string;
          defaultRedirectType: number;
          defaultUtmConfig: string;
          rateLimitEnabled: boolean;
          rateLimitPerMinute: number;
        },
        Name
      >;
      init: FunctionReference<
        "mutation",
        "internal",
        {
          defaultRedirectType?: 301 | 302;
          defaultUtmConfig?: "capture" | "strip" | "passthrough";
          rateLimitEnabled?: boolean;
          rateLimitPerMinute?: number;
        },
        null,
        Name
      >;
      update: FunctionReference<
        "mutation",
        "internal",
        {
          defaultRedirectType?: 301 | 302;
          defaultUtmConfig?: "capture" | "strip" | "passthrough";
          rateLimitEnabled?: boolean;
          rateLimitPerMinute?: number;
        },
        null,
        Name
      >;
    };
    links: {
      checkPassword: FunctionReference<
        "query",
        "internal",
        { code: string; password: string },
        boolean,
        Name
      >;
      create: FunctionReference<
        "mutation",
        "internal",
        {
          code?: string;
          createdBy: string;
          destinationUrl: string;
          expiresAt?: number;
          metadata?: { tags?: Array<string>; title?: string };
          password?: string;
          redirectType?: 301 | 302;
          utmConfig?: "capture" | "strip" | "passthrough";
        },
        { code: string; linkId: string },
        Name
      >;
      get: FunctionReference<
        "query",
        "internal",
        { code: string },
        null | {
          _creationTime: number;
          _id: string;
          clickCount: number;
          code: string;
          createdBy: string;
          destinationUrl: string;
          expiresAt?: number;
          hasPassword: boolean;
          isActive: boolean;
          metadata?: { tags?: Array<string>; title?: string };
          redirectType: 301 | 302;
          utmConfig?: "capture" | "strip" | "passthrough";
        },
        Name
      >;
      hardDelete: FunctionReference<
        "mutation",
        "internal",
        { code: string; createdBy: string },
        null,
        Name
      >;
      listByUser: FunctionReference<
        "query",
        "internal",
        { createdBy: string; limit?: number },
        Array<{
          _creationTime: number;
          _id: string;
          clickCount: number;
          code: string;
          createdBy: string;
          destinationUrl: string;
          expiresAt?: number;
          hasPassword: boolean;
          isActive: boolean;
          metadata?: { tags?: Array<string>; title?: string };
          redirectType: 301 | 302;
          utmConfig?: "capture" | "strip" | "passthrough";
        }>,
        Name
      >;
      resolve: FunctionReference<
        "query",
        "internal",
        { code: string },
        null | {
          destinationUrl: string;
          isPasswordProtected: boolean;
          linkId: string;
          redirectType: number;
          utmConfig?: string;
        },
        Name
      >;
      revoke: FunctionReference<
        "mutation",
        "internal",
        { code: string; createdBy: string },
        null,
        Name
      >;
      update: FunctionReference<
        "mutation",
        "internal",
        {
          code: string;
          createdBy: string;
          destinationUrl?: string;
          expiresAt?: number | null;
          metadata?: { tags?: Array<string>; title?: string };
          password?: string | null;
          redirectType?: 301 | 302;
          utmConfig?: "capture" | "strip" | "passthrough";
        },
        null,
        Name
      >;
    };
  };
