/**
 * HTTP action handler for processing redirects.
 *
 * This module exports a factory function that creates an httpActionGeneric
 * handler. The handler is mounted by the consumer app via the client's
 * `registerRoutes` method.
 *
 * Flow:
 * 1. Parse the short code from the URL path (after the pathPrefix)
 * 2. Resolve the code to a destination URL
 * 3. Check if the link is active, not expired
 * 4. If password-protected, verify the password from query params
 * 5. Handle UTM parameters (capture/strip/passthrough)
 * 6. Record the click asynchronously
 * 7. Return a 301/302 redirect response
 */

import { httpActionGeneric } from "convex/server";
import type { ComponentApi } from "./_generated/component.js";
import { extractUtmParams, stripUtmParams } from "./utils.js";
import type { Id } from "./_generated/dataModel.js";

type RedirectErrorType =
  | "invalid_request"
  | "not_found"
  | "password_required"
  | "invalid_password"
  | "internal_error";

function errorResponse(
  status: number,
  type: RedirectErrorType,
  message: string,
  suggestions: string[] = [],
) {
  return new Response(
    JSON.stringify({
      error: message,
      errorType: type,
      suggestions,
    }),
    {
      status,
      headers: { "Content-Type": "application/json" },
    },
  );
}

/**
 * Create an HTTP action handler for redirects.
 *
 * @param component - The component API reference
 * @param pathPrefix - The prefix to strip from the URL path to get the code
 * @returns An httpAction handler suitable for mounting in http.ts
 */
export function createRedirectHandler(
  component: ComponentApi,
  pathPrefix: string,
) {
  function getCookieValue(
    cookieHeader: string | null,
    key: string,
  ): string | null {
    if (!cookieHeader) return null;
    const parts = cookieHeader.split(";");
    for (const part of parts) {
      const [rawKey, ...rawValue] = part.trim().split("=");
      if (rawKey === key) {
        return decodeURIComponent(rawValue.join("="));
      }
    }
    return null;
  }

  return httpActionGeneric(async (ctx, request) => {
    try {
      const url = new URL(request.url);
      const path = url.pathname;

      // Extract the code from the path by stripping the prefix
      // e.g., pathPrefix="/r/" and path="/r/abc123" => code="abc123"
      let code = path;
      if (pathPrefix && path.startsWith(pathPrefix)) {
        code = path.slice(pathPrefix.length);
      }

      // Remove any trailing slashes
      code = code.replace(/\/+$/, "");

      if (!code) {
        return errorResponse(400, "invalid_request", "No short code provided", [
          `Make sure the request path includes a code after \"${pathPrefix}\"`,
          "Example: /r/abc123",
        ]);
      }

      // Resolve the short code
      const link = await ctx.runQuery(component.links.resolve, { code });

      if (!link) {
        return errorResponse(
          404,
          "not_found",
          "Link not found or has expired",
          [
            "Verify the short code exists and is active",
            "Check if the link has passed its expiration time",
          ],
        );
      }

      // Handle password-protected links
      if (link.isPasswordProtected) {
        const password =
          request.headers.get("x-link-password") ??
          getCookieValue(request.headers.get("cookie"), "link_password") ??
          url.searchParams.get("password");

        if (!password) {
          return errorResponse(
            401,
            "password_required",
            "This link is password protected",
            [
              "Provide password in x-link-password header",
              "Or set link_password cookie",
              "Or include password query param for manual testing",
            ],
          );
        }

        // Verify password by calling the component query
        const valid = await ctx.runQuery(component.links.checkPassword, {
          code,
          password,
        });

        if (!valid) {
          return errorResponse(403, "invalid_password", "Invalid password", [
            "Confirm the password is correct",
            "If you created the link, update its password and try again",
          ]);
        }
      }

      // Determine UTM config (link-level override or global default).
      const config = await ctx.runQuery(component.config.get, {});
      const utmConfig =
        link.utmConfig ?? config?.defaultUtmConfig ?? "passthrough";

      // Extract UTM params from the destination URL for click recording
      const utmParams = extractUtmParams(link.destinationUrl);

      // Also extract UTM params from the incoming request URL (the short link URL)
      const incomingUtm = extractUtmParams(request.url);
      // Merge: incoming UTM params override destination UTM params
      const mergedUtm = { ...utmParams, ...incomingUtm };

      // Determine the final redirect URL based on UTM config
      let redirectUrl = link.destinationUrl;
      if (utmConfig === "strip") {
        redirectUrl = stripUtmParams(redirectUrl);
      } else if (utmConfig === "passthrough") {
        // Forward any UTM params from the short link URL to the destination
        if (Object.keys(incomingUtm).length > 0) {
          const destUrl = new URL(redirectUrl);
          const paramMap: Record<string, string> = {
            utmSource: "utm_source",
            utmMedium: "utm_medium",
            utmCampaign: "utm_campaign",
            utmTerm: "utm_term",
            utmContent: "utm_content",
          };
          for (const [key, paramName] of Object.entries(paramMap)) {
            const val = incomingUtm[key as keyof typeof incomingUtm];
            if (val) {
              destUrl.searchParams.set(paramName, val);
            }
          }
          redirectUrl = destUrl.toString();
        }
      }

      // Extract request metadata for click tracking
      const referrer = request.headers.get("referer") ?? undefined;
      const userAgent = request.headers.get("user-agent") ?? undefined;
      // Convex provides the client IP in the X-Forwarded-For header
      const ip =
        request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
        undefined;
      // Country may be in CF-IPCountry (Cloudflare) or similar header
      const country =
        request.headers.get("cf-ipcountry") ??
        request.headers.get("x-country") ??
        undefined;

      // Record the click before returning to keep analytics and click counts accurate.
      let clickRecorded = true;
      try {
        await ctx.runMutation(component.clicks.recordClick, {
          linkId: link.linkId as Id<"links">,
          code,
          referrer,
          userAgent,
          ip,
          country,
          utmSource: mergedUtm.utmSource,
          utmMedium: mergedUtm.utmMedium,
          utmCampaign: mergedUtm.utmCampaign,
          utmTerm: mergedUtm.utmTerm,
          utmContent: mergedUtm.utmContent,
        });
      } catch (error) {
        clickRecorded = false;
        console.error("Failed to record click", {
          code,
          error: error instanceof Error ? error.message : String(error),
        });
      }

      // Return redirect response
      return new Response(null, {
        status: link.redirectType,
        headers: {
          Location: redirectUrl,
          "Cache-Control":
            link.redirectType === 301
              ? "public, max-age=31536000"
              : "no-cache, no-store, must-revalidate",
          ...(clickRecorded
            ? {}
            : { "X-Link-Shortener-Warning": "click_not_recorded" }),
        },
      });
    } catch (error) {
      console.error("Redirect handler failed", {
        error: error instanceof Error ? error.message : String(error),
      });
      return errorResponse(
        500,
        "internal_error",
        "Unexpected server error while processing redirect",
        [
          "Verify the shortener component is deployed and up to date",
          "Run `npx convex dev` or `npx convex deploy` to publish latest functions",
          "Check server logs for the underlying request error",
        ],
      );
    }
  });
}
