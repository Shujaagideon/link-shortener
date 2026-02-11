"use client";

/**
 * React utilities for @convex-dev/link-shortener.
 *
 * This module provides React-specific helpers. For most use cases,
 * you'll use standard Convex React hooks (useQuery, useMutation)
 * with the functions re-exported via `exposeApi()`.
 */

// Re-export types that React consumers might need
export type { LinkShortenerOptions, ComponentApi } from "../client/index.js";
