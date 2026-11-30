# Wawasan PAPSEL.ID

- Public index: `/wawasan`; detail: `/wawasan/[slug]`.
- Editor: `/admin/artikel`, restricted to admin/super admin. Uses the existing dashboard shell, session and origin-guarded `/api/action`.
- Categories: announcements, land guides, property tips. Drafts and archived articles never appear in public API/detail results.
- Title, summary and body are editor-authored. Indonesian is required; English and Simplified Chinese are optional complete editorial versions. Missing versions display the original Indonesian with a notice, never automatic translation.
- Plain-text body supports blank-line paragraphs, `## Heading` blocks and `- item` lists. HTML/scripts are displayed as text, not executed. Reference URLs must use HTTPS; cover images use existing local raster paths.
- Save as draft, preview in editor, publish, edit or archive. First publication timestamp is preserved on edits; updated date reflects a saved revision.
- `/wawasan/contoh-panduan` is an explicitly labelled, noindex, display-only example. It is not seeded into the database, is not an official land-check procedure and is not a published article. No invented fees, office contacts, official requirements or legal guarantees are provided.
- Verify the facts and official sources before publishing land-related guidance. Never put identity documents, certificates or private contacts into public article content.
- No comments, payment/commission handling, or automatic external publishing is included.

Verification: focused article tests, typecheck/build, `scripts/verify-articles.mjs` for desktop/tablet/mobile and active locales/themes. Write QA must use an isolated database/application, never a second PGlite process on `.data/papsel`.
