# Backend PAPSEL.ID

## Local execution

```sh
npm install
npx tsx scripts/migrate.ts
npx tsx scripts/seed.ts --demo  # explicit illustrative data only; prohibited in production
npm run dev
```

Use `node.exe` for direct Node scripts on Windows. Next development and CLI must **not** concurrently open the same persistent PGlite directory. Stop Next before migrate/seed/bootstrap CLI, then restart. Tests use separate real in-memory engines or isolated scratch directories, not mock rows.

- Without `DATABASE_URL`, development uses actual embedded PostgreSQL/PGlite at `.data/papsel` (or `PGLITE_DATA_DIR`).
- Production refuses to start database access without `DATABASE_URL`. Use PostgreSQL and persistent storage, NOT PGlite or ephemeral serverless filesystem.
- Migrations `001`–`005` are ordered and tracked in `schema_migrations`. Existing-v1 upgrade, empty migration, reopen and repeat are exercised. Run migrations as a single deployment job before starting replicas.
- No automatic data seed, default account password, verified badge or activity. Explicit demo seed contains six illustrative properties, a locked demo advertiser, no traffic/favorites/inquiries, and clearly marked demo descriptions/images. Reset before production; don't present demo as available inventory.

## Administrator bootstrap

Set `ADMIN_EMAIL`, `ADMIN_PASSWORD` (12+ characters, maximum bcrypt 72 bytes), optional `ADMIN_NAME` in the process environment. Then:

```sh
npx tsx scripts/bootstrap-admin.ts
```

This creates a new `super_admin`; existing email is refused, never silently elevated or reset. The runtime API only allows super administrators to change roles. A PostgreSQL trigger protects the last active super administrator. No credentials are printed by the bootstrap code. Do not commit local credentials or `.env.local`.

## API and authorization

See `PROJECT-CONTRACT.md` for actions and payloads. Implemented node-runtime routes:

- `GET /api/bootstrap` public settings/locations/categories and current user.
- `GET /api/properties` SQL search, category, regency/district/village, price, area, certificate, allowlisted sorts, integer pagination. Public results remain published only. `limit` caps at 100; map clients paginate using `total/pages`, not assume all markers fit one response.
- `GET /api/properties/[slug]` public published data or authenticated owner/staff private preview. Public output has no document IDs/contact PII.
- `GET /api/agents` and `/api/agents/[id]` verified, unsuspended identities only; no private phone/email/documents.
- `POST /api/action` authenticated action dispatcher and explicitly allowed public registration/login/reset/inquiry/report/support/analytics actions. Unrecognized action fails closed.
- `GET /api/dashboard` per-account listings/favorites/forwarded inquiry previews, notifications, profile, sessions, support and aggregated analytics.
- `GET /api/admin` staff-only; moderator excludes users, settings, global logs, agent identity documents and tickets. Administrator/root have full administration; moderator cannot export.
- `POST /api/upload` multipart image/document; `GET /api/document/[id]` owner or admin/root only.
- `GET /api/export` real CSV, ExcelJS XLSX and jsPDF PDF. No formula execution; non-admin inquiry exports exclude visitor PII. Revenue is rejected with monetization disabled or without actual paid payment rows.

All JSON/exports/private documents use `Cache-Control: no-store`. Mutation requests, including uploads, require an exact same `Origin` as `APP_URL`. Set `APP_URL` to the exact actual origin (127.0.0.1 and localhost differ). Cookies are opaque random session tokens, hashed in the database, HttpOnly + SameSite=Lax; Secure in production. Authorization reads current database role/suspension every request. DB calls are parameterized. Numeric property fields are serialized as JavaScript numbers.

Workflow is draft → submitted (logged) → pending_review → approved → published; approval and publication are separate. Edits of published listings require review again. Activation never bypasses review, duplication produces a draft, every moderation transition is logged. Upload IDs must belong to the owner and have the correct kind before association. Private PDFs never receive a public URL; downloads are attachment-only with nosniff and sandbox headers. Image signatures and decoder are validated, pixels limited, metadata stripped by WebP re-encode. PDFs require signature, size cap and private storage; this is not antivirus scanning.

Inquiry consent timestamp/version and explicit forwarding actor/recipient history are recorded. Advertiser dashboards redact buyer email, phone and internal notes even after forwarding; contacts remain centralized at PAPSEL.ID. Administrators access contact information and can assign/track inquiries. Identity verification never asserts legal title verification.

## Reset and notifications

All key workflows create in-app notifications. Email/WhatsApp are **not claimed delivered** by default. `forgotPassword` always returns the same generic response. Without configured `MAIL_HTTP_URL` **and** `MAIL_HTTP_TOKEN`, no reset token is generated and the audit explicitly records nondelivery. With configuration, a 10-second HTTP POST sends `{to,subject,text}` with Bearer authorization. The gateway must be controlled and HTTPS in production. Successful HTTP acceptance isn't proof of final mailbox delivery. Failures remove the token and log only nondelivery, never token/body. Reset tokens are random, hashed, expire in one hour, one-use transactionally, and revoke all sessions. Password changes revoke sessions too.

## Analytics limitations and staging checklist

Events store no raw IP. Server-side rate keys use salted IP hashes only if a trusted reverse proxy is configured; by default all development requests share a local key. `TRUST_PROXY=true` is safe only behind a proxy which strips untrusted incoming X-Forwarded-For, prevents direct application access, and supplies the client address. Rate limits are persisted PostgreSQL counters, shared across replicas; not a substitute for edge abuse protection. Add cleanup/retention jobs for rate counters, expired sessions/tokens, audit/event retention and unassociated uploads before launch.

Views are actual events, deduplicated per salted daily visitor/property for 30 minutes. Client page timing is self-reported; no geolocation or individual visitor identities are exposed. Unique visitors are approximate pseudonymous counts, not verified persons. No source-based or geography estimates are fabricated. Full session-duration and cross-day visitor tracking require a consent/privacy-reviewed stable analytics design before claiming those metrics.

External PostgreSQL connectivity, multi-replica migration locking, SMTP/gateway delivery, malware scanning, backups/restore, TLS/proxy configuration, upload quotas across concurrent replicas, load testing, payment provider and geographic analytics are **not** verified by local PGlite tests. Production needs a separate staging run on external PostgreSQL with backup, HTTPS, trusted proxy, secret rotation, upload durability/scanning, retention and monitoring. There is deliberately no fake checkout/payment integration.

## Verification

```sh
npx tsx --test tests/backend*.test.ts
npx tsc --noEmit
```

Vertical slices were written test-first and observed RED before implementation. Last full run: 13 tests passed, 0 failed (real PostgreSQL engine); TypeScript check passed. API live smoke on `http://127.0.0.1:3001`: bootstrap 200, property page 200 with `total=6`, agents 200 with zero fabricated verified agents, unauthenticated dashboard/admin both 401. Parent owns final full UI/browser/build verification.
