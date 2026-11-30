# Latest local verification

This records local verification for the PAPSEL.ID repository update. It is not production approval.

## Verified

- Unit/integration suite: **241 passed, 0 failed** (`npm test`, with `CMS_TEST_URL` pointing at the project development server), rerun after the image and footer-notice updates.
- `npm run typecheck`: passed.
- `npm run build`: passed.
- Public browser audit: 87 checks; no recorded JavaScript errors, failed visible images or horizontal overflow within the tested coverage.
- Isolated acceptance browser suite: 21 passed.
- Isolated article lifecycle: draft visibility, editor persistence, preview/publish, public title-link navigation and body, search, archive visibility; passed with no browser JavaScript errors.
- Focused preference workflows: 69 navigations, 10 account API readbacks, no browser JavaScript errors. Verified save/cancel/reload, live system-theme changes, visitor/account separation, second-account defaults, logout/relogin, nine admin pages and overflow checks at widths 1440/1024/768/390.
- Focused preference combinations: Indonesian and English, each with light/dark/system. This focused result does **not** establish exhaustive all-route or all-locale coverage. Mandarin has separate targeted tests/scripts; do not infer full Mandarin coverage from the focused run.
- Image-only browser verification: supplied sunset hero and all four named location photos loaded on desktop/mobile in light/dark themes, with no page errors or horizontal overflow. Supplied files were copied unchanged and SHA-256 matched.
- Footer notice: title and full three-paragraph text match About in Indonesian, English and Mandarin across desktop/mobile and light/dark themes (12 cases), with no page errors or horizontal overflow. Existing notice styling and other legal defaults remain unchanged.

## Fixes included

- Normalize equivalent email spellings before selecting authentication rate-limit buckets.
- Revalidate checked credentials and suspension under a user-row lock before session issuance; reject stale password changes.
- Invalidate outstanding account reset links on password change; preserve other accounts' links and allow newly issued links.
- Recheck article mutation authorization inside the write transaction, locking actor and session rows.
- Validate listing moderation and owner mutations against the current locked row, preventing stale publication of replacement content.
- Revalidate current actor and initiating session inside listing mutations, survey administration and password changes, rejecting revoked/expired sessions or lost staff authorization before effects. The shared guard locks the user before the session; regressions assert no target, audit, notification or credential effects after rejection.
- Correct two Mandarin labels for land-release documentation and productive plants.
- Improve browser QA readiness, bounded waits and persisted diagnostics. The article cold-development navigation failure was traced to compilation/Fast Refresh, not a proven production-link defect.

## Open limitations and decisions

- The exhaustive all-route preference matrix remains **unverified**. A long development-browser run stalled at `/dashboard/bantuan` in Indonesian/dark; its precise crash/hang cause remains unproven. The separately labelled focused lifecycle run passed.
- Concurrency regressions use real isolated in-memory PGlite with deterministic interleavings. Independent-connection PostgreSQL lock contention was not exercised.
- Footer copy now matches the approved About facilitation/commission notice. Older role descriptions elsewhere, including FAQ/terms and hero text, still conflict; broader policy alignment requires explicit owner approval. No automatic site-wide policy rewrite was made.
- PostgreSQL backup/restore, mail delivery, official domain/TLS, private-storage permissions, real listing rights, legal approval and operational recovery remain operator gates. See [PRODUCTION-OPERATIONS.md](PRODUCTION-OPERATIONS.md) and [LAUNCH-CHECKLIST.md](LAUNCH-CHECKLIST.md).
- QA writes used isolated databases. Local database files, private documents, credentials, scratch evidence and build output are not part of the repository update.
