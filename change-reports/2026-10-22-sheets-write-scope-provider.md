# Change report — Google Sheets write access (OAuth provider declaration fix)

- **Task (user's words)**: "Google Sheet Integration in the web app only provides read access not write access... I want to correct this thing."
- **Date**: 2026-10-22
- **Branch**: `ws-4/sheets-google-drive-provider` (worktree `/home/dust/dust-sheets-fix`), merged to `main` as PR **#325** (merge commit `e8808e4`)
- **Fixed point..HEAD**: `4926b92` (origin/main)..`3dc7ec9`, two commits (`67979a8` fix + `3dc7ec9` review fix)
- **Files touched**: `front/lib/api/actions/servers/google_sheets/metadata.ts` (+8/−1), `front/lib/actions/mcp_internal_actions/mcp_servers_metadata.test.ts` (+41), `AGENTS.md` (+59). Plus (uncommitted, scratch): `.scratch/doc-collector/SCOPE_FIX_PLAN.md` — RESOLVED section appended.
- **Totals**: +108 / −1 across 3 tracked files.

## What was asked / what was done

**Asked**: make the Google Sheets integration in the web app write-capable. Since the 2026-10-20 connect, `list_spreadsheets` (Drive read) worked but every write tool (`create_spreadsheet`, `update_cells`, `append_data`, …) 403'd — the workspace connection's token carried only drive read scopes.

**Done**: root cause pinned to a one-line metadata declaration — `GOOGLE_SHEETS_SERVER.serverInfo.authorization.provider` was `"gmail"`, the only google-family outlier (gmail, google_calendar, google_drive all declare `google_drive`). Fixed to `google_drive`, with a regression test locking the pattern, AGENTS.md record, and the SCOPE_FIX_PLAN corrected. The scope-forwarding machinery that the 10-20 spec suspected (dialog → `AuthorizationInfo.scope` → `extraConfig.scope` → `provider.start()`) was verified correct end-to-end and was **not** changed.

## Walkthrough

### `front/lib/api/actions/servers/google_sheets/metadata.ts` — hunk 1 (provider declaration)

```diff
     authorization: {
+      // Must ride google_drive like every other google-family server (gmail,
+      // google_calendar, google_drive): the gmail provider's platform_actions
+      // flow demands client_id/client_secret the connect dialog never sends,
+      // while google_drive accepts {scope} — the connect dialog forwards this
+      // server's scope as extraConfig.scope, so the consent actually requests
+      // the spreadsheets scope. Declaring gmail here silently dropped it and
+      // tokens came back read-only.
-      provider: "gmail" as const,
+      provider: "google_drive" as const,
       supported_use_cases: ["personal_actions", "platform_actions"] as const,
       scope:
         "https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive.readonly" as const,
     },
```

**Code:** the static `ServerMetadata.authorization` entry served for every `google_sheets` MCP server view now names `google_drive` as its OAuth provider. This literal flows to the SPA inside `MCPServerViewType.server.authorization` (via `MCPServerViewResource.toJSON` → `getAuthorization()`), and every connect surface passes `authorization.provider` verbatim into `setupOAuthConnection` → `GET /w/:wId/oauth/:provider/setup`. `scope` (spreadsheets + drive.readonly) is unchanged.

**Logic:** the provider determines two things at connect time. (1) Validation: `GmailOAuthProvider.isExtraConfigValid("platform_actions")` returns `!!(extraConfig.client_id && extraConfig.client_secret)` — credentials the connect dialog never sends for internal servers (it sends only `{scope}`), so a gmail-provider setup **failed validation** in `createConnectionAndGetSetupUrl` before reaching Google. (2) Consent construction: `GoogleDriveOAuthProvider.setupUri` uses `extraConfig?.scope ?? <read-only drive defaults>` — with provider `google_drive`, the dialog's `{scope: "spreadsheets … drive.readonly"}` is accepted as valid extraConfig and forwarded to the consent screen. Declaring `gmail` therefore made it structurally impossible for the sheets scope to reach any consent; the workspace connection that did exist rode google_drive with no scope and got the read-only default triple (`drive.metadata.readonly`, `drive.readonly`, `drive.labels.readonly`) — exactly the observed signature (Drive reads OK, Sheets writes 403).

**Technical:** metadata is compiled into **front-api and front-workers** (no DB migration — views 274/275 already carry the correct `oauthScope`; `getAuthorization()` overlays it at serialization). The stale Sep-20 SPA bundle needs **no rebuild**: it already forwards `authorization.scope` (live proof — Gmail's connect works through the same dialog and the gmail provider throws "Missing authorization scope" when the scope is absent, so its flow cannot silently lose one). Runtime token refresh is unaffected: connections resolve per server id (`getConnectionForMCPServer`), and a google_drive-provider connection refreshes against the managed Google client's server-side credentials. The already-connected bad connection (`con_Q8Ac4If5X3`) remains valid-but-read-only until the operator re-connects — code does not invalidate it.

### `front/lib/actions/mcp_internal_actions/mcp_servers_metadata.test.ts` — hunk 1 (regression test)

```diff
+  it("rides the google_drive provider for every google-family OAuth server", () => {
    // (comment: why gmail-provider declarations are structurally broken —
    // validation demands BYOO creds the dialog never sends; google_drive
    // accepts {scope} and the dialog forwards it)
+    for (const serverName of AVAILABLE_INTERNAL_MCP_SERVER_NAMES) {
+      const authorization =
+        INTERNAL_MCP_SERVERS[serverName].metadata.serverInfo.authorization;
+      if (!authorization) continue;
+      const scope = "scope" in authorization ? authorization.scope : undefined;
+      const scopeValues = scope?.split(" ") ?? [];
+      const isGoogleFamily = scopeValues.some((scopeValue) =>
+        scopeValue.startsWith("https://www.googleapis.com/")
+      );
+      if (!isGoogleFamily) continue;
+      expect(authorization.provider, `${serverName} … must ride the google_drive provider …`)
+        .toBe("google_drive");
+    }
+    // (sheets-specific pin: provider must be google_drive and scope must
+    // contain the spreadsheets scope — the reported bug)
+    …
+  });
```

**Code:** pure-metadata test in the existing `mcp_servers_metadata.test.ts` suite (no server instantiation, no DB). It scans every internal server's declared authorization; any server whose scope list contains a `googleapis.com` scope must declare provider `google_drive`; then two pinned assertions for `google_sheets` (provider + `spreadsheets` scope containment). The `"scope" in authorization` guard is required because the authorization union has members without a `scope` property (e.g. `confluence_tools`) — the first commit's direct `.scope` access was caught by the lefthook front-typecheck.

**Logic:** prevents the bug class "new google-family server declares the wrong provider" (a future docs/slides server copying the sheets entry would have reproduced this exactly). The general loop covers the class; the sheets-specific block documents the concrete reported failure.

**Technical:** red-verified — with the metadata reverted to `"gmail"` the suite fails (`1 failed | 5 passed`); with the fix it passes 6/6. Review round removed a tautological `scopes.length > 0` assertion (unreachable-fail by construction, since `isGoogleFamily` derives from the same array) and a shadowed `scope` binding.

### `AGENTS.md` — hunk 1 (work-history entry)

**Code/Logic:** one new entry under `# Work history` (prepended, house format): report, corrected root cause (explicitly superseding the 10-20 spec's suspected direction), the fix, the still-owed deploy/heal steps, and new gotchas.

**Technical:** doc-only; the entry records that the sheets saga history lives on an unmerged docs branch, so this PR carries the corrected story standalone against origin/main's AGENTS.md.

### `.scratch/doc-collector/SCOPE_FIX_PLAN.md` (uncommitted scratch, main checkout)

Appended a `## RESOLVED (2026-10-22)` section: each of the plan's three "where is the scope dropped" suspects checked out clean (view resource overlay — `mcp_server_view_resource.ts` `getAuthorization()`/`toJSON`; dialog forwarding — `submitConnectMCPServerDialogForm.ts:58-69`; setup route parse), the actual root cause, the fix + branch, and the deploy/heal checklist. Original plan text preserved above for the record.

## Architecture impact

The change sits in the internal-MCP-server metadata layer, which feeds three consumers:

```mermaid
flowchart TD
  subgraph metadata["GOOGLE_SHEETS_SERVER.serverInfo.authorization (compiled)"]
    P["provider: google_drive"]
    S["scope: spreadsheets + drive.readonly"]
  end
  P --> V["MCPServerViewResource.getAuthorization() — overlays view.oauthScope onto scope"]
  V --> SPA["ConnectMCPServerDialog — forwards authorization.provider + scope"]
  SPA -->|"GET /oauth/google_drive/setup?extraConfig={scope}"| SETUP["createConnectionAndGetSetupUrl — isExtraConfigValid ✓"]
  SETUP --> G["Google consent (google_drive client, google_drive/finalize redirect)"]
  G --> T["connection token: spreadsheets + drive.readonly"]
  T --> EX["tool execution: getConnectionForMCPServer(by server sId) → token"]
  EX --> WS["create_spreadsheet / update_cells / append_data → Sheets API ✓"]

  P -. "before: provider gmail" .-> X["isExtraConfigValid(platform_actions) ✗ (client_id/secret required) → connect could never carry scope; scopeless google_drive connection → read-only token"]
```

- **Direct callers of the changed literal**: the SPA connect dialog (provider label, setup URL, finalize handshake `data.provider === provider`), the API-side `isExtraConfigValid`, and `provider.start()` scope selection. All read the same compiled constant — one source of truth.
- **No schema/deploy-order coupling**: `mcp_server_views.oauthScope` rows (274/275) already hold the sheets scope; connections are keyed by server sId, not provider.
- **Behavioral shift**: with the rolled front-api, a sheets connect now completes via the google_drive client and yields a write-capable token. Personal-actions connects (if ever used) become google_drive personal OAuth with the sheets scope — consistent with the google_drive server.
- **No API surface change**, no env vars, no migrations.

## Pros and cons

**Pros**
- One-line root-cause fix; the failure was a static declaration, so the repair is a static declaration (metadata.ts hunk) — no new moving parts.
- Class-level regression lock (test hunk): any future googleapis-scoped server with a non-google_drive provider fails CI with a message explaining why.
- Zero migration/deploy-coupling: views and connections are already provider-agnostic; healing is an operator re-connect, not data surgery.
- Corrects the investigation record (SCOPE_FIX_PLAN + AGENTS.md) so the next reader doesn't re-chase the scope-forwarding red herring.

**Cons**
- Provider label UX: the sheets connect button/consent now shows the **google_drive** OAuth app name (identical to today's Gmail connect — consistent, but "Google Drive" naming on a Sheets connect may draw questions).
- The existing read-only connection stays live-and-broken until the operator re-connects; nothing in code detects or surfaces "your connection lacks write scope" (tokeninfo verification is manual — noted by the Spec reviewer as the one hardening gap).
- The exact click-path that produced the original scopeless google_drive connection was never pinned (the gmail-provider dialog flow 500s at validation before reaching Google); the fix is independent of it, but the archaeology is honestly incomplete in the record.
- First consent after deploy requests `prompt=consent` re-authorization — the operator will see a full consent screen (expected, not a regression).

## Risks & follow-ups

- **Operator heal (the only remaining step)**: re-connect Google Sheets in Uday (Company Data → Tools → Google Sheets → Connect) — the consent will now request `spreadsheets` + `drive.readonly` via the google_drive client (full consent screen, `prompt=consent`). Then **flip views 274/275 back to `platform_actions`** (the known UI-connect flip, one UPDATE, established pattern) → verify tokeninfo scopes include `spreadsheets` → create the "IREPS Comparative Analysis" sheet. Until the re-connect, sheets stays read-only (the old scopeless connection is still the one attached).
- If `create_spreadsheet` hangs again (the 2026-10-20 transport-level hang, unresolved), check the Sheets API enablement on GCP project **1008992785046** specifically — a scope fix does not address a disabled API.
- No finalize-time assertion that Google's granted scopes ⊇ requested scopes (Google can silently narrow); accepted as manual verification for this workspace size.
- Note: the DSML tool-call-leak fix is still NOT deployed — it lives as uncommitted changes in the main checkout, not on main, so the `e8808e4` images do not include it. This roll carries only the sheets fix (plus whatever merged to main by Oct-17/22).
- New gotcha for the record: this host's awscli silently returns empty/None from `ecr describe-images` in some invocations (intermittent across identical calls, both with and without `--image-ids`); the raw no-query output + local sort is the reliable path. Also `deploy_gate.sh` does NOT assume a role (unlike tf.sh) — assume `ProssimaWorkspacesAdminRole` first and export the creds into the detached process.

## Verification

- `NODE_ENV=test npm test -w front -- lib/actions/mcp_internal_actions/mcp_servers_metadata.test.ts` → **6/6 passed** (40.8s) with the fix; **1 failed | 5 passed** with metadata reverted to `gmail` (red-proof of the regression test); 6/6 again after the review-round edit.
- `npx biome check` on both changed front files → clean ("No fixes applied").
- `npm -w front-api run tsgo` → exit 0. Lefthook pre-commit on both commits: ggshield ✓, biome ✓, front-typecheck ✓ (the hook caught a union-type error in the first test draft — fixed in `3dc7ec9`).
- PR #325 CI: danger-front ✓, danger-connectors ✓, format-check ✓, react-doctor ✓, tsgo × 4 ✓ (no full test-shard run — cheap-gates PR policy).
- Two-axis review (parallel sub-agents): Standards — approve (1 substantive nit: dead assertion → fixed in `3dc7ec9`); Spec — matches corrected spec, no scope creep, deploy-heal conditionality noted.
- **Deployed live (same session)**: build-aws on the merge push built exactly the front pair (resolve-components → front-api + front-workers) → `deploy_gate.sh deploy front-api front-workers` with ProssimaWorkspacesAdminRole creds: **gate 3/3** (core-migrate, connectors-migrate, front-migrate all exit 0) → roll (force-new-deployment both services) → **stable** → post-deploy complete (connectors post-deploy leg correctly skipped — not in this roll, no schema change). **Running digests == ECR latest**: front-api `sha256:ebb7fc6b…` and front-workers `sha256:96b127be…`, both tagged `e8808e4`/`latest`, pushed 2026-10-22 12:19 — running containers match exactly. **healthz 200**; **0 CloudWatch alarms in ALARM state** after the roll.
- **Not run**: live tokeninfo scope decode and a real `create_spreadsheet` — both require the operator re-connect (steps below in Risks).
