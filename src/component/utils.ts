/**
 * Utility functions for the link shortener component.
 * These are pure functions (no Convex context) used by mutations/queries.
 */

// Base62 character set: 0-9, a-z, A-Z
const BASE62_CHARS =
  "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

const CODE_LENGTH = 7;

/**
 * Generate a cryptographically random 7-character base62 short code.
 * Uses Web Crypto API (available in Convex edge runtime).
 *
 * 62^7 = ~3.52 trillion possible codes, making brute-force enumeration
 * impractical.
 */
export function generateCode(): string {
  const bytes = new Uint8Array(CODE_LENGTH);
  crypto.getRandomValues(bytes);
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += BASE62_CHARS[bytes[i] % BASE62_CHARS.length];
  }
  return code;
}

/**
 * Validate that a custom short code meets requirements:
 * - 1-128 characters long
 * - Only alphanumeric characters, hyphens, and underscores
 * - Does not start with a hyphen or underscore
 */
export function validateCode(code: string): {
  valid: boolean;
  error?: string;
} {
  if (code.length === 0) {
    return { valid: false, error: "Code cannot be empty" };
  }
  if (code.length > 128) {
    return { valid: false, error: "Code cannot exceed 128 characters" };
  }
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(code)) {
    return {
      valid: false,
      error:
        "Code must start with an alphanumeric character and contain only alphanumeric characters, hyphens, and underscores",
    };
  }
  return { valid: true };
}

/**
 * Allowed URL schemes for destination URLs.
 * Only http and https are permitted to prevent open redirect attacks
 * via javascript:, data:, file:, or other dangerous schemes.
 */
const ALLOWED_SCHEMES = new Set(["http:", "https:"]);

/**
 * Validate that a URL is well-formed and uses an allowed scheme.
 * Returns a normalized URL string on success.
 */
export function validateUrl(url: string): {
  valid: boolean;
  normalizedUrl?: string;
  error?: string;
} {
  // Reject empty or whitespace-only URLs
  const trimmed = url.trim();
  if (trimmed.length === 0) {
    return { valid: false, error: "URL cannot be empty" };
  }

  // Cap URL length to prevent abuse (8KB is generous)
  if (trimmed.length > 8192) {
    return {
      valid: false,
      error: "URL exceeds maximum length of 8192 characters",
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: "Invalid URL format" };
  }

  if (!ALLOWED_SCHEMES.has(parsed.protocol)) {
    return {
      valid: false,
      error: `URL scheme "${parsed.protocol}" is not allowed. Only http: and https: are permitted`,
    };
  }

  // Reject URLs with credentials (user:pass@host) to prevent phishing
  if (parsed.username || parsed.password) {
    return {
      valid: false,
      error: "URLs with embedded credentials are not allowed",
    };
  }

  return { valid: true, normalizedUrl: parsed.toString() };
}

/**
 * Hash a string using SHA-256 via Web Crypto API.
 * Returns a hex-encoded hash string.
 */
export async function sha256Hex(input: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

const PASSWORD_HASH_VERSION = "pbkdf2";
const PBKDF2_ITERATIONS = 210_000;
const PBKDF2_KEY_LENGTH_BYTES = 32;

async function hashPasswordLegacy(password: string, salt: string): Promise<string> {
  return sha256Hex(`${salt}:${password}`);
}

async function hashPasswordPbkdf2(password: string, salt: string): Promise<string> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: encoder.encode(salt),
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    keyMaterial,
    PBKDF2_KEY_LENGTH_BYTES * 8,
  );
  const bytes = Array.from(new Uint8Array(bits));
  const hashHex = bytes.map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${PASSWORD_HASH_VERSION}$${PBKDF2_ITERATIONS}$${hashHex}`;
}

function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

/**
 * Hash a password with a per-link salt.
 * Uses PBKDF2 with SHA-256 and includes an algorithm/version prefix.
 */
export async function hashPassword(
  password: string,
  salt: string,
): Promise<string> {
  return hashPasswordPbkdf2(password, salt);
}

/**
 * Verify a password against a stored hash and salt.
 */
export async function verifyPassword(
  password: string,
  salt: string,
  storedHash: string,
): Promise<boolean> {
  if (storedHash.startsWith(`${PASSWORD_HASH_VERSION}$`)) {
    const computed = await hashPassword(password, salt);
    return constantTimeEquals(computed, storedHash);
  }

  // Backward compatibility with legacy SHA-256 hashes.
  const legacy = await hashPasswordLegacy(password, salt);
  return constantTimeEquals(legacy, storedHash);
}

/**
 * Hash an IP address with the daily rotating salt.
 * The daily rotation means historical correlation is limited
 * to within a single day.
 */
export async function hashIp(ip: string, dailySalt: string): Promise<string> {
  return sha256Hex(`${dailySalt}:${ip}`);
}

/**
 * Generate a random salt string (32 hex characters).
 */
export function generateSalt(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Get today's date string in YYYY-MM-DD format (UTC).
 */
export function getTodayDateString(): string {
  return new Date().toISOString().split("T")[0];
}

/**
 * Extract UTM parameters from a URL.
 * Returns an object with any UTM params found.
 */
export function extractUtmParams(url: string): {
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmTerm?: string;
  utmContent?: string;
} {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return {};
  }

  const result: Record<string, string> = {};
  const paramMap: Record<string, string> = {
    utm_source: "utmSource",
    utm_medium: "utmMedium",
    utm_campaign: "utmCampaign",
    utm_term: "utmTerm",
    utm_content: "utmContent",
  };

  for (const [param, key] of Object.entries(paramMap)) {
    const value = parsed.searchParams.get(param);
    if (value) {
      result[key] = value;
    }
  }

  return result;
}

/**
 * Strip UTM parameters from a URL, returning a clean URL.
 */
export function stripUtmParams(url: string): string {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }

  const utmParams = [
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_term",
    "utm_content",
  ];

  for (const param of utmParams) {
    parsed.searchParams.delete(param);
  }

  return parsed.toString();
}
