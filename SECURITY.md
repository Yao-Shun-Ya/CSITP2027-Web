# Security policy

This repository hosts the source code and content of the **CSITP2027** project
website (a Next.js application with a small SQLite backend for the guestbook,
visit analytics and the admin area). It is a **self-hosted** site: there is no
managed platform in front of it, so the operator of a deployment is responsible
for TLS, firewall rules, environment secrets and backups (see
[`docs/DEPLOY.md`](docs/DEPLOY.md)).

## Reporting a vulnerability

Please report suspected vulnerabilities **privately** through GitHub:

1. Open the repository's **Security** tab → **Report a vulnerability**
   (GitHub Security Advisory). This creates a private thread visible only to
   the maintainer and you.
2. Do **not** open a public issue with exploit details, and do not include
   secrets, real admin passwords or personal data in the report.

This is a student project maintained on a best-effort basis; please allow a
reasonable time for a reply before any public disclosure. We will credit
reporters in the advisory unless you prefer otherwise.

## In scope

- Authentication / session handling of `/admin` (cookie `csitp_session`,
  HMAC-signed tokens, the `proxy.ts` gate and the login rate limit).
- Content Security Policy and other security headers, cache-control mistakes
  that could serve a stale or wrong asset to other visitors.
- XSS / HTML injection through Markdown, guestbook messages, query parameters
  or JSON-LD.
- Injection, request-smuggling-like body handling, oversized-body bypasses
  (the API accepts at most 8 KB per JSON body).
- Rate-limit bypasses on `/api/track`, `/api/presence`, `/api/og`, the
  guestbook, reactions and login.
- Exposure of secrets (`.env.local`, session secret, IP salt, admin password
  hash) or personal data (raw IP addresses — the site stores only salted
  SHA-256 hashes, see `lib/server/request.ts`).
- Dependency confusion / malicious package reports for the pinned dependencies
  in `pnpm-lock.yaml`.

## Out of scope

- Findings that require a compromised browser, installed malicious extension,
  or physical access to the server.
- Volumetric denial of service or bot spam against a deployment (operational,
  not a code defect) — though reports about cheap rate-limit bypasses are
  welcome.
- The **content** of the site (numbers, claims, references, wording). Those
  are research statements with their own provenance and guardrails
  (`content/claims.json`, `docs/COMPLIANCE.md`); please raise content
  corrections as a normal issue.
- The admin UI's lack of delete / publish-to-frontend features — this is a
  documented limitation (`docs/CONTENT_GUIDE.md`), not a vulnerability.
- Security of the paper artifacts themselves (`cxr-selective-trust`,
  `MGD_Project`) — report those to their own repositories.

## What the site already does (for triage)

- `/admin` is gated in `proxy.ts` **before** rendering: the session cookie is
  verified (HMAC + expiry) on every request; a forged cookie gets a 307 to
  `/login?next=…` and no admin HTML is streamed.
- Every page response carries a per-request nonce CSP
  (`script-src 'self' 'nonce-…'`, no `unsafe-inline`/`unsafe-eval` in
  production), `X-Frame-Options: DENY`, `nosniff`,
  `Referrer-Policy: strict-origin-when-cross-origin`, a minimal
  `Permissions-Policy` and HSTS.
- The admin password is derived with `scrypt` and compared with
  `timingSafeEqual`; sessions live 8 hours in an `HttpOnly; SameSite=Lax`
  cookie (`Secure` in production).
- The production server binds `127.0.0.1:3000` behind Caddy; forwarded client
  IPs are only trusted when `TRUST_PROXY=1` is set explicitly, otherwise all
  requests share one rate-limit bucket.
- Visit events store `sha256(ip + IP_SALT)` only, never the raw IP.

## Supported versions

Only the latest commit of the `main` branch is supported. There are no
backports.
