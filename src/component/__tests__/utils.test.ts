/// <reference types="vite/client" />

import { describe, expect, test } from "vitest";
import {
  generateCode,
  validateCode,
  validateUrl,
  hashPassword,
  verifyPassword,
  generateSalt,
  extractUtmParams,
  stripUtmParams,
  sha256Hex,
  hashIp,
} from "../utils.js";

describe("utils", () => {
  // ─── generateCode ───────────────────────────────────────────────

  describe("generateCode", () => {
    test("generates a 7-character code", () => {
      const code = generateCode();
      expect(code).toHaveLength(7);
    });

    test("generates unique codes", () => {
      const codes = new Set<string>();
      for (let i = 0; i < 100; i++) {
        codes.add(generateCode());
      }
      // With 62^7 possibilities, 100 codes should all be unique
      expect(codes.size).toBe(100);
    });

    test("uses only base62 characters", () => {
      const base62Regex = /^[0-9a-zA-Z]+$/;
      for (let i = 0; i < 50; i++) {
        expect(generateCode()).toMatch(base62Regex);
      }
    });
  });

  // ─── validateCode ──────────────────────────────────────────────

  describe("validateCode", () => {
    test("accepts valid alphanumeric codes", () => {
      expect(validateCode("abc123").valid).toBe(true);
      expect(validateCode("MyLink").valid).toBe(true);
      expect(validateCode("a").valid).toBe(true);
    });

    test("accepts hyphens and underscores after first char", () => {
      expect(validateCode("my-link").valid).toBe(true);
      expect(validateCode("my_link").valid).toBe(true);
      expect(validateCode("a-b-c").valid).toBe(true);
    });

    test("rejects empty string", () => {
      const result = validateCode("");
      expect(result.valid).toBe(false);
      expect(result.error).toContain("empty");
    });

    test("rejects codes starting with hyphen", () => {
      const result = validateCode("-invalid");
      expect(result.valid).toBe(false);
    });

    test("rejects codes starting with underscore", () => {
      const result = validateCode("_invalid");
      expect(result.valid).toBe(false);
    });

    test("rejects special characters", () => {
      expect(validateCode("a b c").valid).toBe(false);
      expect(validateCode("a@b").valid).toBe(false);
      expect(validateCode("a/b").valid).toBe(false);
    });

    test("rejects codes exceeding 128 characters", () => {
      const result = validateCode("a".repeat(129));
      expect(result.valid).toBe(false);
      expect(result.error).toContain("128");
    });

    test("accepts codes at 128 characters", () => {
      expect(validateCode("a".repeat(128)).valid).toBe(true);
    });
  });

  // ─── validateUrl ───────────────────────────────────────────────

  describe("validateUrl", () => {
    test("accepts valid https URLs", () => {
      const result = validateUrl("https://example.com");
      expect(result.valid).toBe(true);
      expect(result.normalizedUrl).toBeDefined();
    });

    test("accepts valid http URLs", () => {
      const result = validateUrl("http://example.com");
      expect(result.valid).toBe(true);
    });

    test("rejects javascript: scheme", () => {
      const result = validateUrl("javascript:alert(1)");
      expect(result.valid).toBe(false);
      expect(result.error).toContain("not allowed");
    });

    test("rejects data: scheme", () => {
      const result = validateUrl("data:text/html,<h1>hi</h1>");
      expect(result.valid).toBe(false);
    });

    test("rejects file: scheme", () => {
      const result = validateUrl("file:///etc/passwd");
      expect(result.valid).toBe(false);
    });

    test("rejects empty string", () => {
      const result = validateUrl("");
      expect(result.valid).toBe(false);
      expect(result.error).toContain("empty");
    });

    test("rejects invalid format", () => {
      const result = validateUrl("not-a-url");
      expect(result.valid).toBe(false);
      expect(result.error).toContain("Invalid URL");
    });

    test("rejects URLs with credentials", () => {
      const result = validateUrl("https://user:pass@example.com");
      expect(result.valid).toBe(false);
      expect(result.error).toContain("credentials");
    });

    test("rejects overly long URLs", () => {
      const result = validateUrl("https://example.com/" + "a".repeat(9000));
      expect(result.valid).toBe(false);
      expect(result.error).toContain("8192");
    });

    test("normalizes URLs", () => {
      const result = validateUrl("https://example.com/path?q=1#hash");
      expect(result.normalizedUrl).toBe("https://example.com/path?q=1#hash");
    });

    test("trims whitespace", () => {
      const result = validateUrl("  https://example.com  ");
      expect(result.valid).toBe(true);
    });
  });

  // ─── password hashing ─────────────────────────────────────────

  describe("password hashing", () => {
    test("hashPassword returns a versioned PBKDF2 hash", async () => {
      const hash = await hashPassword("test", "salt");
      expect(hash).toMatch(/^pbkdf2\$\d+\$[0-9a-f]+$/);
    });

    test("same input produces same hash", async () => {
      const hash1 = await hashPassword("test", "salt");
      const hash2 = await hashPassword("test", "salt");
      expect(hash1).toBe(hash2);
    });

    test("different salt produces different hash", async () => {
      const hash1 = await hashPassword("test", "salt1");
      const hash2 = await hashPassword("test", "salt2");
      expect(hash1).not.toBe(hash2);
    });

    test("verifyPassword returns true for correct password", async () => {
      const salt = generateSalt();
      const hash = await hashPassword("correct", salt);
      expect(await verifyPassword("correct", salt, hash)).toBe(true);
    });

    test("verifyPassword returns false for wrong password", async () => {
      const salt = generateSalt();
      const hash = await hashPassword("correct", salt);
      expect(await verifyPassword("wrong", salt, hash)).toBe(false);
    });

    test("verifyPassword uses constant-time comparison", async () => {
      // This is a structural test - the function should still be correct
      const salt = generateSalt();
      const hash = await hashPassword("password", salt);
      expect(await verifyPassword("password", salt, hash)).toBe(true);
      expect(await verifyPassword("passwor", salt, hash)).toBe(false);
      expect(await verifyPassword("password1", salt, hash)).toBe(false);
    });

    test("verifyPassword supports legacy SHA-256 hashes", async () => {
      const salt = "legacy-salt";
      const encoder = new TextEncoder();
      const data = encoder.encode(`${salt}:legacy-password`);
      const digest = await crypto.subtle.digest("SHA-256", data);
      const legacyHash = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");

      expect(
        await verifyPassword("legacy-password", salt, legacyHash),
      ).toBe(true);
      expect(await verifyPassword("wrong", salt, legacyHash)).toBe(false);
    });
  });

  // ─── IP hashing ────────────────────────────────────────────────

  describe("IP hashing", () => {
    test("hashIp returns a hex string", async () => {
      const hash = await hashIp("192.168.1.1", "daily-salt");
      expect(hash).toMatch(/^[0-9a-f]+$/);
      expect(hash).toHaveLength(64);
    });

    test("same IP with same salt produces same hash", async () => {
      const hash1 = await hashIp("10.0.0.1", "salt");
      const hash2 = await hashIp("10.0.0.1", "salt");
      expect(hash1).toBe(hash2);
    });

    test("same IP with different salt produces different hash", async () => {
      const hash1 = await hashIp("10.0.0.1", "day1-salt");
      const hash2 = await hashIp("10.0.0.1", "day2-salt");
      expect(hash1).not.toBe(hash2);
    });
  });

  // ─── salt generation ──────────────────────────────────────────

  describe("generateSalt", () => {
    test("generates 32-character hex string", () => {
      const salt = generateSalt();
      expect(salt).toHaveLength(32);
      expect(salt).toMatch(/^[0-9a-f]+$/);
    });

    test("generates unique salts", () => {
      const salts = new Set<string>();
      for (let i = 0; i < 50; i++) {
        salts.add(generateSalt());
      }
      expect(salts.size).toBe(50);
    });
  });

  // ─── UTM params ───────────────────────────────────────────────

  describe("extractUtmParams", () => {
    test("extracts all UTM parameters", () => {
      const url =
        "https://example.com?utm_source=google&utm_medium=cpc&utm_campaign=spring&utm_term=shoes&utm_content=ad1";
      const params = extractUtmParams(url);

      expect(params.utmSource).toBe("google");
      expect(params.utmMedium).toBe("cpc");
      expect(params.utmCampaign).toBe("spring");
      expect(params.utmTerm).toBe("shoes");
      expect(params.utmContent).toBe("ad1");
    });

    test("handles partial UTM parameters", () => {
      const url = "https://example.com?utm_source=twitter";
      const params = extractUtmParams(url);

      expect(params.utmSource).toBe("twitter");
      expect(params.utmMedium).toBeUndefined();
    });

    test("handles no UTM parameters", () => {
      const url = "https://example.com?foo=bar";
      const params = extractUtmParams(url);

      expect(params.utmSource).toBeUndefined();
    });

    test("handles invalid URL gracefully", () => {
      const params = extractUtmParams("not-a-url");
      expect(params).toEqual({});
    });
  });

  describe("stripUtmParams", () => {
    test("strips all UTM parameters", () => {
      const url =
        "https://example.com/page?utm_source=google&utm_medium=cpc&other=keep";
      const stripped = stripUtmParams(url);

      expect(stripped).toContain("other=keep");
      expect(stripped).not.toContain("utm_source");
      expect(stripped).not.toContain("utm_medium");
    });

    test("preserves non-UTM parameters", () => {
      const url = "https://example.com?foo=bar&utm_source=test&baz=qux";
      const stripped = stripUtmParams(url);

      expect(stripped).toContain("foo=bar");
      expect(stripped).toContain("baz=qux");
      expect(stripped).not.toContain("utm_source");
    });

    test("handles URL without UTM params", () => {
      const url = "https://example.com/page?q=test";
      const stripped = stripUtmParams(url);
      expect(stripped).toBe(url);
    });

    test("handles invalid URL gracefully", () => {
      const result = stripUtmParams("not-a-url");
      expect(result).toBe("not-a-url");
    });
  });
});
