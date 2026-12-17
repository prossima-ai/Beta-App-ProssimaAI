# Frame share link dead + frame preview spins forever — diagnosis (prod-evidenced)

**Task:** "this conversation returned me a dashboard by using frames, but the frame is not opening and the share link in this conversation is also not working" — Dashboard_Keeper agent, conversation `yyTeixnGYs` in workspace `ashish` (HUSJWOfOVI), Pod `vlt_wFfpJPnR3w`.
**Date:** 2026-12-16 · **Branch:** ws-4/uday-docs-site (no repo code changed — diagnosis only)
**Files touched:** `.scratch/frame-share-diag/db_check.py` (new, untracked, read-only DB probe; bastion launched and TERMINATED)
**Diff:** +214/−0 (one new scratch script). Fixed point: n/a (untracked file only).

## Verdict (one paragraph)

Neither failure is a bug in this conversation or in the agent's work — the dashboard frame and its share row are real and correct in the DB. **Both symptoms share one terminal cause: the viz Next.js service that serves the `/content` render page has never been deployed at D2**, so every Frame in this deployment renders as a dead iframe pointed at `https://uday.prossimatech.com/content?…`, which the static SPA does not route (the SPA fallback serves the app shell; the React router 404s inside the sandboxed iframe; the parent iframe component never receives its ready handshake → eternal spinner). The share link adds a second, independent layer: the auto-created share row is scoped `workspace_and_emails` with **zero email grants** and the file's `userId` is NULL, so anonymous viewers get a hard 404 from `/api/v1/public/frames/:token`; only logged-in workspace members pass the API — and then hit the dead iframe anyway. `infra/aws/ecs_app.tf` documents this exact gap in the `VIZ_PUBLIC_URL` comment: *"No viz service is deployed at D2; … rendering (the only real viz callers) fails per-use until one exists."*

## What was asked / what was done

The user reported, with screenshots, that (1) clicking the Frame produced by the Dashboard_Keeper agent in the conversation shows an endless spinner in the right panel, and (2) the share link the agent posted (`https://uday.prossimatech.com/share/frame/c5315e3e-b975-4f35-b9de-662aa2d5c670`) "is not working".

Diagnosis path: code trace of the whole frames pipeline (creation tool → file row → auto-share row → share metadata route → public content route → SPA share page → Frame renderers → viz iframe), live HTTP probes against prod, and a read-only prod DB query through a throwaway SSM bastion. No code was changed; no live service was touched beyond launching and terminating the diagnostic bastion.

## Findings — the evidence chain

### 1. The share token is REAL — the agent did not fabricate the URL

DB (query via bastion `i-0be51fc2f3821003d`, terminated after):

```
files row 122: fileName=rmpu_operations_dashboard.frame.tsx
  contentType=application/vnd.uday.frame  status=ready  version=1
  useCase=conversation  userId=NULL  workspaceId=2
  useCaseMetadata={"conversationId":"yyTeixnGYs","lastEditedByAgentConfigurationId":"Jbjx4FxJlq"}
  mountFilePath=w/HUSJWOfOVI/conversations/yyTeixnGYs/files/rmpu_operations_dashboard.frame.tsx

shareable_files row 1: fileId=122  token=c5315e3e-b975-4f35-b9de-662aa2d5c670
  shareScope=workspace_and_emails  sharedBy=NULL  expiresAt=NULL

sharing_grants: (empty)
workspaces ashish (HUSJWOfOVI): sharingPolicy=all_scopes
```

The row is created automatically by `FileResource.markAsReady` (`front/lib/resources/file_resource.ts:602-622`) with `getDefaultFrameShareScope()` — which returns **`workspace_and_emails` for EVERY workspace policy** (`front/lib/api/share/frame_sharing.ts:14-25`, carries a `TODO(2026-04-08 FRAME SHARING)` acknowledging the rework). The agent's `get_interactive_content_file_share_url` call returned this real URL; the conversation message is honest.

### 2. The share link's API behaves differently per viewer class — live probes

```
GET https://api.prossimatech.com/api/share/frame/c5315e3e-…   → 200 (metadata: title, vizUrl, requiresEmailVerification:false, showSignUpCta:true)
GET https://uday.prossimatech.com/share/frame/c5315e3e-…      → 200 (static SPA shell; Hostinger serves it; the OG-injecting Cloudflare worker is a known non-live future target)
GET https://api.prossimatech.com/api/v1/public/frames/c5315e3e-… → 404 {"error":{"type":"file_not_found","message":"File not found."}}
GET https://uday.prossimatech.com/content                     → 200 but serves the SPA index — no /content React route exists in front-spa/src/app/routes.tsx (verified on origin/main and in the deployed-era tree)
```

The 404 for anonymous viewers comes from `front-api/routes/v1/public/frames/[token]/index.ts`: scope `workspace_and_emails` requires the file owner (bypass), a workspace member session, a verified frame-session email, or a grant — the DB has **grants: 0** and **file.userId: NULL**, so the owner bypass can never match anyone (`isFileOwner = auth.user.id === file.userId`; NULL ≠ any id). Logged-in workspace members DO pass (`isWorkspaceMemberWithAccess = scope==="workspace_and_emails" && auth`) — which is why the page loads for the operator and then shows the broken frame rather than a 404.

### 3. The terminal cause: no viz service at D2

Both renderers — in-conversation `FrameRenderer` (`front/components/assistant/conversation/interactive_content/FrameRenderer.tsx:438`) and the public share page's `PublicFrameRenderer` (`PublicFrameRenderer.tsx:91-95`) — mount `VisualizationActionIframe` with `src = ${vizUrl}/content?…` (`VisualizationActionIframe.tsx:775-791`). `vizUrl` resolves to `https://uday.prossimatech.com` (share metadata returns exactly this). The `/content` route belongs to the **viz Next.js app** (`viz/app/content/page.tsx` — a server component taking `searchParams`; SSR `accessToken` mode for public shares, RPC `identifier` mode for the in-app panel). A Next server for it has never been deployed in this architecture (static Hostinger SPA + Hono front-api + workers). `infra/aws/ecs_app.tf:1926-1931`:

```tf
# VIZ_PUBLIC_URL: read by getVizPublicUrl() (config.ts:419, THROWS when
# cannot load the workspace. No viz service is deployed at D2; the
# rendering (the only real viz callers) fails per-use until one exists.
{ name = "VIZ_PUBLIC_URL", value = local.public_urls.app },
```

So: in-conversation panel → iframe → SPA fallback inside a sandboxed iframe → no handshake → spinner forever. Share page (logged-in member) → iframe → same dead route → blank/404 area. Share page (anonymous) → API 404 → error state. The agent's claim "the pin and share URL are stable" is true; stability is not the problem — renderability is.

### Walkthrough — the one changed file

**`.scratch/frame-share-diag/db_check.py` (new)** — reusable read-only prod-DB probe in the established `.scratch/deepcheck-330/db_check.py` + `.scratch/model-check/launch_bastion.py` pattern: assume `ProssimaWorkspacesAdminRole` via botocore, read `FRONT_DATABASE_URI` from `prossima-prod-secret-front`, launch an AL2023 t3.small bastion in the app-task SG with the SSM profile, open an SSM port-forward to RDS on local 15433, run 10 read-only SELECTs (workspace policy, frame file row, useCaseMetadata/mountFilePath, shareable_files row by token, sharing_grants, workspace users, pod space, data JSON file row, recent conversations), then terminate the instance in `finally` (verified terminated: `i-0be51fc2f3821003d`).
**Code:** pure boto3/botocore + subprocess psql; no writes anywhere; `-I`-isolated invocation.
**Logic:** the public route's 404 exits are enumerable from code but the deciding inputs (shareScope, grants, userId, sharingPolicy) only exist in prod — the script pins them.
**Technical:** two of the ten queries errored benignly (`users.fullName` column doesn't exist under that name; no `spaces` table — pods live elsewhere); all decision-relevant queries returned. Bastion lifetime ~3 min. Known-good pattern per AGENTS.md; psql from a fresh AL2023 bastion needs `dnf install postgresql16` only for bastion-side runs — this script runs psql locally through the tunnel, so no bastion packages needed.

## Architecture impact

```mermaid
flowchart LR
  subgraph Browser
    P[Conversation panel / Share page] --> FPI[FrameRenderer / PublicFrameRenderer]
    FPI -->|iframe src| IF["iframe: vizUrl/content?…"]
  end
  IF -->|HTTP GET| H["uday.prossimatech.com (Hostinger static SPA)"]
  H -->|no /content route → SPA fallback| DEAD["React router: no match → dead iframe, spinner forever"]
  P -->|clientFetch credentials:include| API["api.prossimatech.com/api/v1/public/frames/:token"]
  API --> AUTH["resolveOptionalAuth: bearer or workos_session cookie"]
  AUTH --> CHECKS{"scope=workspace_and_emails:<br/>owner? member? grant? frame-session?"}
  CHECKS -->|anonymous, grants=0, userId=NULL| NF["404 file_not_found"]
  CHECKS -->|logged-in member| OK["200 metadata + viz accessToken"] --> IF
  DB[(shareable_files / files / sharing_grants)] --> API
  VIZ["viz Next app: /content (NEVER DEPLOYED at D2)"]:::missing
  classDef missing fill:#fdd,stroke:#c00,stroke-dasharray: 5 5
```

Layers touched: none (diagnosis). The finding lands on the viz service layer — the only missing deployment — plus two product-level defaults (`getDefaultFrameShareScope`, agent-file `userId` NULL) that shape the share surface.

## Pros and cons of the situation as found (what any fix must weigh)

**Pros (current state):** the data is durable and honest — file row `ready`, data JSON in the pod mount, share row real; the share ACL default (`workspace_and_emails`, zero grants) is conservative — nothing is exposed publicly by accident; the gap is documented in TF rather than silent.

**Cons:** every Frame in the deployment is unrenderable — a whole feature surface (conversation preview, Pod banner pin, public share pages, `screenshot`/`export_interactive_content_file` viz callers) fails per-use; the agent-visible contract is broken (the agent truthfully reports a share URL that cannot work for outsiders); anonymous recipients see an opaque `File not found` instead of an explanation or the email-verification flow; the auto-scope TODO means even "public-allowed" workspaces get member-only shares by default.

## Risks & follow-ups

1. **Fix = deploy the viz Next service** (new public host/path, e.g. `viz.prossimatech.com` via ALB + cert SAN, new task def/service running `viz/`, then point `VIZ_PUBLIC_URL` at it and set `ALLOWED_VISUALIZATION_ORIGIN=https://uday.prossimatech.com`). This is an infra project of the #264-class, not a code patch — needs the operator's go.
2. **Share scope default** — `getDefaultFrameShareScope` returns `workspace_and_emails` for every policy (TODO in code). Decide: should `all_scopes` workspaces auto-share `public`? Until then, "anyone with the link" requires an explicit UI re-share to public.
3. **Agent-created frames have `userId=NULL`** — the owner bypass on the public route can never match; harmless under today's defaults (member path covers logged-in staff) but breaks `emails_only` owner expectations and any future owner-scoped logic. Ticket-worthy.
4. The operator-facing expectation to reset: until the viz service exists, no Frame anywhere in Uday (any agent, any conversation, any share) will render — the spinner and the share-page breakage will recur for every future dashboard.

## Verification

- Live: `curl` probes as quoted above — metadata 200, public frames 404, SPA shell 200, `/content` returns SPA index (no route).
- DB: all decision rows quoted in Findings; grants empty; policy `all_scopes`.
- Bastion `i-0be51fc2f3821003d`: SSM online → tunnel up → queries → terminated (confirmed in script output).
- Not run: no authenticated-browser reproduction of the share page (needs a real WorkOS session); the logged-in-member 200 path is established from code (`isWorkspaceMemberWithAccess`) + the anonymous-404 probe, not from a live authenticated fetch.
- No repo code changed; nothing to typecheck or test.
