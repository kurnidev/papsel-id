# Production operations — configuration is not verification

This runbook supplements [LAUNCH-CHECKLIST.md](LAUNCH-CHECKLIST.md). It is not a production approval, a claim of working official contacts, or evidence of a backup/restore drill. These tools do not provision infrastructure, load `.env` files, change settings, send mail, or upload documents. Supply environment variables through an approved secret manager/process launcher; never put secrets into command arguments, shell history, screenshots or tickets.

## Read-only production gate

From the repository root:

```sh
node scripts/production-check.mjs
```

The report contains check names and fixed descriptions, **never environment values**. Exit codes:

- `1`: blocked by missing/invalid configuration or inaccessible/insecure private-directory metadata.
- `2`: syntactic checks completed, but mandatory manual evidence remains. **Not launch-ready.** The checker deliberately cannot emit an automatic production approval.

Required environment configuration:

| Variable | Local check | Still requires external evidence |
| --- | --- | --- |
| `NODE_ENV` | Exactly `production` | Actual deployment uses the intended runtime |
| `APP_URL` | HTTPS origin; no credentials, path other than `/`, query or fragment | DNS, TLS, canonical/reset URLs and ownership of the official domain |
| `DATABASE_URL` | `postgres:` or `postgresql:` URL with host and database; PGlite rejected | PostgreSQL reachability/version, least privilege, TLS certificate verification, migrations, backup and isolated restore |
| `RATE_LIMIT_SALT` | Present, at least 32 characters | Generated with sufficient entropy, rotated securely; distributed rate limiting for multiple instances |
| `MAIL_HTTP_URL` + `MAIL_HTTP_TOKEN` | Both present together; endpoint HTTPS, without URL credentials | Provider contract, authorized sender, actual reset mail delivery/expiry/single use and monitoring |

The checker performs no network requests. A syntactically valid URL does not establish that a domain, mailbox, database, or provider exists. Both mail settings are required for production; an absent pair is blocked, not silently treated as configured. Secrets must be protected in the environment and at rest; environment-only transport does not protect against privileged local process inspection.

### Private uploads and official contacts

The application currently stores private PDFs at `<deployment working directory>/.data/private` (see `lib/uploads.ts`), not an invented configurable upload location. Provision this persistent directory before launch. The checker only reads metadata; it does not create it or inspect any document content.

- POSIX: private directory must have no group/other permission bits (normally `0700`); files should be `0600`. Verify the service account owns the directory/files and all ancestor/mount permissions; review existing files separately. Directory permission checks do not inspect every existing file or establish mounted-volume security.
- Windows: review NTFS ACLs for the service identity, administrators, backup operator and inherited access. Node mode bits cannot prove ACL confidentiality; this remains **manual/unverified**.
- Reject symlink/junction at the private directory itself. Review ancestor links, mount layout, persistence, encryption, quota, antivirus/quarantine, download authorization and audit events manually. Never expose `.data` through the web server/static root.
- Official WhatsApp/email are application settings reviewed by an authorized administrator, not fabricated environment defaults. Confirm ownership and test actual contact flows with the operator. The checker does **not** read, mutate, or assert working official contact configuration.

## PostgreSQL backup

### Prerequisites

Install trusted PostgreSQL client tools on the operator host; verify their versions privately. `pg_dump` must be compatible with the source server (it cannot dump a newer server major version); use a restore client/server combination supported by PostgreSQL. A tool on `PATH` is trusted executable code. Source database credentials need only the privileges needed for the approved backup. Require authenticated TLS to remote PostgreSQL, normally `sslmode=verify-full` with an approved CA configuration in `DATABASE_URL`.

Prepare an existing, access-restricted parent directory **outside the repository** and outside publicly served paths. Restrict ancestor directories/NTFS ACLs and prevent untrusted users from replacing paths while the tool runs. The tool does not create directories or choose a default destination. Do not use a tracked file, public directory, predictable shared temporary directory, or local PGlite database as a production backup.

Inject `DATABASE_URL` into the process environment securely, then run, replacing the path with an operator-approved absolute destination:

```sh
node scripts/database-backup.mjs backup --output /secure/backups/approved-backup.dump --dry-run
node scripts/database-backup.mjs backup --output /secure/backups/approved-backup.dump
```

On Windows use an absolute native path such as `D:/restricted-backups/approved-backup.dump`; the volume/directory must already exist. Examples do not provision those paths.

- Dry-run validates configuration and destination only; it does not check executables, connect, create an archive, or verify recovery.
- Real backup invokes `pg_dump --format=custom --no-password`. `DATABASE_URL` is passed as the child process's **`PGDATABASE` environment variable**, which libpq accepts as a connection URI. No URL/credentials are passed in argv or printed. App mail credentials are not forwarded. Password prompting is disabled.
- Archive bytes go through an exclusively created `wx` output descriptor (`0600` where supported), not `pg_dump --file`. Existing outputs are refused, including in dry-run. Canonical parent paths are checked against the repository.
- The tool checks regular/nonempty output, custom-format `PGDMP` signature and SHA256, then reports byte count and checksum. This is an integrity check, **not proof the archive can restore**. No checksum sidecar is automatically created: keep the reported checksum in separate protected evidence/manifest storage. A hash stored with a writable archive is not authenticity evidence.
- Tool errors remove the partial output where possible. Abrupt termination, machine failure or cleanup/permission errors may leave a partial file; never treat an unrecorded/incomplete run as a backup.
- Child stdout/stderr diagnostics are suppressed to prevent connection strings/provider secrets leaking into logs. CLI failures intentionally use a fixed generic message; diagnose install, access, compatibility and server errors only in an approved private workflow, without publishing credentials.
- PostgreSQL custom archives are **not encrypted**. Encrypt before off-host transfer, use private encrypted storage and immutable/offline copies with access logging. The script does not schedule, encrypt, upload, rotate or delete backups. A database dump does not contain global roles, server configuration, public photos or private PDFs.

## Isolated restore drill (never a production target)

An operator must provision and independently verify a dedicated, empty, disposable PostgreSQL target first. This tool does not create a target or prove it is empty/isolated. Restrict network/credentials so the restore account cannot reach/write production; restore archives are trusted executable database content and must not come from untrusted parties. Take an approved recovery snapshot before any operational intervention.

Inject **explicit** target parameters through the approved launcher, not argv:

- `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`, `PGSSLMODE` are all required.
- `PGDATABASE` must be a plain database name, never a URI/conninfo string.
- Remote targets require `PGSSLMODE=verify-full`; use `PGSSLROOTCERT` when needed. Loopback targets additionally allow `disable` or `require` for an isolated local drill. Loopback is not proof of isolation.
- Set `RESTORE_TARGET_ISOLATED=true` **only after** independently checking host, port, database, account permissions and network isolation. This is an operator assertion, not automated evidence.
- Pass `--target-database` matching `PGDATABASE`, `--sha256` from the protected backup record and `--confirm-restore`. These guards are required even for restore dry-run. The tool rejects an exact host/port/database match with `DATABASE_URL` when it is available; aliases, tunnels, URI overrides and source identity cannot be proved locally. Do not rely on this lexical guard as the safety boundary.

With the input archive outside the repository, use a trusted recorded checksum (the placeholder below is **not** a valid checksum):

```sh
node scripts/database-backup.mjs restore --input /secure/backups/approved-backup.dump --target-database isolated_drill --sha256 REPLACE_WITH_TRUSTED_64_HEX_SHA256 --confirm-restore --dry-run
node scripts/database-backup.mjs restore --input /secure/backups/approved-backup.dump --target-database isolated_drill --sha256 REPLACE_WITH_TRUSTED_64_HEX_SHA256 --confirm-restore
```

Do not put `PGPASSWORD` or a connection URI on the command line. The child receives only approved runtime environment and explicit PostgreSQL target parameters; `DATABASE_URL` is not forwarded to `pg_restore`. The tool validates regular/nonempty custom-format input and checksum, then passes its descriptor as stdin to:

```text
pg_restore --dbname= --format=custom --single-transaction --exit-on-error --no-owner --no-privileges --no-password
```

The empty `--dbname=` requests direct database restore using libpq's explicit environment defaults instead of rendering a SQL script; no connection credentials appear in argv. PostgreSQL's [pg_restore documentation](https://www.postgresql.org/docs/current/app-pgrestore.html) requires `--dbname` for direct restore; omitting it would not read `PGDATABASE` as a restore target. The empty argument selects direct mode while [libpq environment defaults](https://www.postgresql.org/docs/current/libpq-envars.html) supply the target. There is no `--clean`, `--create`, owner reassignment or destructive overwrite automation. Use an empty target; conflicts fail rather than silently replacing existing objects. Suppressed diagnostic output must not be confused with success: a nonzero exit causes failure.

A successful command reports `restore-command-completed` with `verifiedRestore:false`, **not** verified recovery. Independently validate migrations/schema, constraints, approved table counts/relationships, authentication/session behavior, listing moderation/publication visibility, inquiry ownership and document metadata-to-file correspondence. Restore private/public file snapshots separately and test authorized downloads without exposing originals. Record actual commands/tool versions (redacted), source snapshot ID, target isolation evidence, checksum, start/end time, measured RPO/RTO, validation results and approver. Disable outbound mail/webhooks for the drill. Destroy the isolated environment securely after evidence approval.

## Retention, deletion and launch evidence checklist

None of these manual gates is automatically marked complete:

- [ ] Named operations owner, incident escalation contact, backup frequency, approved RPO/RTO and recovery drill cadence.
- [ ] Legally approved retention periods for private IDs/PDFs, photos, inquiries, sessions, audit logs and backups; no invented universal retention duration.
- [ ] Document consent/purpose, lawful access, deletion requests, legal holds and access review/rotation procedures.
- [ ] Consistent database + public-photo + private-document snapshots; retention and secure deletion of replicas, encrypted backups and restore environments. Explain delayed deletion in immutable backups and apply deletions after disaster recovery before reopening service.
- [ ] Encryption keys stored separately, restore-key access tested, least-privilege access and monitoring/alert delivery verified.
- [ ] Official domain/TLS, mail delivery, official contacts, real inventory/publication rights and Indonesian legal approval independently supplied and signed off.
- [ ] Successful isolated real PostgreSQL backup/restore plus application smoke checks, then all gates in LAUNCH-CHECKLIST.md.

## Verification status and test boundary

Run the regression suite without provisioning or contacting any database:

```sh
node --import tsx --test tests/production-readiness.test.ts
```

These tests exercise the real configuration, filesystem, safety/checksum validation and CLI redaction logic in isolated Hermes scratch directories. **MOCK** invocation tests inject fake executable runners backed by child Node processes, not real `pg_dump`/`pg_restore`. Mock bytes begin with the format signature solely to test the plumbing; they are not a PostgreSQL backup and are removed with the scratch directory. Passing these tests cannot establish PostgreSQL client compatibility, dump validity, connectivity or a verified restore.

At implementation verification, neither `pg_dump` nor `pg_restore` was discoverable on this host's PATH. **Real database backup/restore remains blocked and unverified** until trusted clients and an operator-provisioned isolated PostgreSQL environment are available. No live infrastructure, real database backup, restore, upload or email delivery was performed.
