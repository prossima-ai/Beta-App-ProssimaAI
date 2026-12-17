# Change report — sandbox unblocked on S3 + files-tool arg tolerance + Files-tab Open

- **Task (user's words):** "tools like google sheet and github are not working correctly into the platform and sandbox/computer is not fully reachable.. Find out the real reason then we will move to the solution."
- **Date:** 2026-11-04/05 · **Branches:** `ws-4/sandbox-s3-mount-adapter` (**PR #411, MERGED 22:03Z**) + one commit on `ws-4/open-files-in-side-panel` (**PR #401**)
- **Files touched (PR #411):** 4 · **+180 / −8** approx; (PR #401 follow-up): 1 file

## Diagnosis (evidence-pinned, live prod)

| Symptom | Root cause | Evidence |
|---|---|---|
| Every sandbox exec errors | GCS mount adapter selected on an S3 deployment → `getServiceAccount()` throws (`SERVICE_ACCOUNT is required but not set`) | DB: 9/9 execs (actions 1190–1203) same error <1s; env+secrets+SecretsManager: no SERVICE_ACCOUNT; `sandbox_function_invocations` = 0 rows ever |
| `files__list` validation error | zod discriminated union rejects `scope` emitted as JSON string by deepseek-chat | screenshot error text matches; schema is `z.discriminatedUnion("type", …)` |
| xlsx renders as raw text | Agent wrote CSV bytes via `files__create` into a `.xlsx` path (after sandbox failed); Office→PDF renderer also unstaged (`DOCUMENT_RENDERER_URL` absent) | DB action 1194 args (`content_type: "text/csv"`, path `.xlsx`); task def env scan |
| Click downloads / no Open menu / modal | PR #401 not deployed (unmerged) + Files-tab kebab had no Open item | PR state + deployed-SPA analysis |
| GitHub unusable | No GitHub OAuth app staged at all (`OAUTH_GITHUB_APP_*` absent everywhere) | env/secrets scan |
| Sheets writes 403 | Stale read-only connection; Google auth itself fine (client-ID-only flow) | provider code + connection rows |

## What was done

### PR #411 (merged)

**`front/lib/api/file_system/dust_file_system.ts`** — new exported `selectSandboxAdapter({workspaceId, storageBackend, mounts, sandboxOnlyMounts})`: `s3` → `S3FileSystemBackend.createSandboxAdapter` (mount-s3 + STS, the E1 path); `gcs` → the GCS adapter, exactly as before. `DustFileSystem.setupSandboxMount/refreshSandboxMount` now call it via a private method that reads `fileStorageConfig.getStorageBackend()` — the SAME `STORAGE_BACKEND` flag FileStorage uses. Data plane untouched (it routes through FileStorage and is storage-neutral; the S3 backend's data-plane methods stay deferred and unused).
**Code lens:** adapter construction is pure (bucket string + targets), selection is synchronous. **Logic lens:** one selection flag for storage everywhere — the sandbox can no longer disagree with the data plane about where files live. **Technical lens:** on prod (`STORAGE_BACKEND=s3`) sandbox execs mount via mount-s3 with E1 STS credentials; no GCP credential is ever consulted, so the SERVICE_ACCOUNT throw is unreachable on that path.

**`front/lib/api/actions/servers/files/metadata.ts`** — `coerceJsonStringArg` wrapper (zod `z.preprocess`: JSON-parse string args, passthrough non-JSON so the ordinary error still surfaces) applied to `LIST_SCOPE_SCHEMA`, now exported for tests.
**Logic:** weak models that stringify nested args get a working tool instead of a validation wall; genuinely malformed input still fails loudly.

**Tests (red-first):** `sandbox_adapter_selection.test.ts` (S3→S3 adapter, GCS→GCS adapter; red on main — helper absent and behavior always-GCS) and `metadata.test.ts` (object ok, JSON-string parsed, non-JSON rejected, wrong shape rejected). Neighbor suites: `lib/api/file_system` + `lib/api/actions/servers/files` + `lib/file_storage` → 237 passed / 13 skipped; tsgo + biome clean.

### PR #401 follow-up commit

**`ConversationFileExplorer.tsx`** — `onOpenInPanel` drops the `opensInSidePanel` gate (every type opens the `file_preview` panel, which renders the download fallback); `getExtraFileMenuItems` adds an **Open** kebab item (frames keep the interactive panel) via the existing extra-menu plumbing — zero shared-component changes. file_explorer suites 61/61.

## CI incident during this run (root-caused + fixed)

Both PRs failed `tsgo: not found` in the sdks/js build on hosted runners: the `setup-node-deps` action's `restore-keys` prefix-matching restored a **September-era** `workspaces-node-modules` cache (predating `@typescript/native-preview` in sdks/js devDeps) while the exact keys no longer matched the lockfile. Fix: deleted both stale caches via the Actions caches API → re-runs took the cold `npm ci` path → every check green on both PRs. Fresh caches are being saved by those runs.

## Operator items still outstanding (not code)

1. **Deploy**: front-api + front-workers roll to ship #411 (and #401 when merged) + SPA rebuild/upload for the chip UX.
2. **Stage `DOCUMENT_RENDERER_URL`** (Gotenberg) — Office→PDF previews (xlsx/docx/pptx in panel) stay broken until it exists.
3. **GitHub OAuth app** creds (`OAUTH_GITHUB_APP_PLATFORM_ACTIONS_CLIENT_ID` + secret) — GitHub toolset can never connect without them.
4. **Re-connect Google Sheets** (workspace connection) to pick up the spreadsheets scope — writes 403 on the stale read-only token.

## Verification

- Local: both new test files green (2+4), neighbor suites 237/13-skip, tsgo front clean, biome clean, explorer suites 61/61.
- CI: PR #411 all checks pass → merged by operator (0bcd0711). PR #401 all checks pass, MERGEABLE/CLEAN.
- Live re-verification owed post-deploy: a sandbox exec should succeed (no SERVICE_ACCOUNT error), `files__list` with a stringified scope should list files.
