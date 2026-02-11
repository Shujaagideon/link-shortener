# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-02-06

### Added

#### Core Link Management

- **Create short links** with auto-generated 7-character base62 codes (3.5
  trillion combinations)
- **Custom short codes** with validation (alphanumeric, hyphens, underscores,
  max 128 chars)
- **Update destination URL** for existing codes with ownership verification
- **Revoke links** (soft delete) - preserves analytics data while disabling
  redirects
- **Hard delete links** - permanently removes link and all associated click
  records
- **Resolve short codes** to destination URLs with active/expiration checks

#### Redirect Handling

- **HTTP action endpoint** for processing redirects, mountable via
  `registerRoutes()`
- **Configurable redirect type** per link: 301 (permanent, cached) or 302
  (temporary, not cached)
- **Path prefix support** using Convex `pathPrefix` routing (e.g., `/r/` or `/`
  for custom domains)

#### Click Analytics

- **Click tracking** with timestamp, referrer, user agent, hashed IP, and
  country
- **IP privacy**: SHA-256 hashing with daily rotating salt (IPs never stored in
  plaintext)
- **Clicks over time** query with configurable granularity (hour, day, week)
- **Top referrers** query with configurable limit and time range
- **Geographic breakdown** by country code
- **Link stats summary**: total clicks, unique visitors, top referrer, top
  country, last click time

#### UTM Parameter Handling

- **Three modes**: `capture` (store in analytics), `strip` (remove from
  destination), `passthrough` (forward to destination)
- Per-link UTM config override or global default
- Extracts and stores `utm_source`, `utm_medium`, `utm_campaign`, `utm_term`,
  `utm_content`

#### Security Features

- **URL validation**: only `http:` and `https:` schemes allowed (blocks
  `javascript:`, `data:`, `file:`)
- **Credential rejection**: URLs with embedded `user:pass@host` are rejected
- **Configurable rate limiting**: per-user sliding window (default 60
  creations/minute, toggleable)
- **Password-protected links**: SHA-256 hashed with per-link random salt,
  constant-time comparison
- **Component isolation**: all tables are isolated from the host app via Convex
  component boundary

#### Optional Features

- **Expiration dates** for short codes (lazy expiration check at resolve time)
- **Link metadata**: optional title and tags for organization
- **Global configuration**: singleton config table with sensible defaults

#### Developer Experience

- **Class-based client** (`LinkShortener`) with full TypeScript types
- **Functional API** (`exposeApi()`) for re-exporting authenticated functions to
  React clients
- **`registerRoutes()` helper** for mounting HTTP redirect handler
- **Test helpers** exported via `@convex-dev/link-shortener/test`
- **Comprehensive test suite**: 60+ tests covering links, clicks, analytics,
  config, and utilities
- **Example app**: full React + Vite dashboard demonstrating all features

### Security Considerations

- Open redirect mitigation via URL scheme validation
- Cryptographically random code generation prevents enumeration
- Rate limiting prevents link creation abuse
- Password hashing with per-link salt prevents rainbow table attacks
- IP hashing with daily rotating salt limits temporal correlation
- Constant-time password comparison prevents timing attacks
- Input length limits on referrer (2048), user agent (1024), country (10), UTM
  params (256)
- URL length limit (8192 characters) prevents storage abuse

## [0.0.0] - Initial scaffold

- Template component scaffold from `create-convex --component`
