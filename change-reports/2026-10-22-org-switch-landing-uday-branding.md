# Change report — org-switch landing fix + last Uday branding swap

- **Task** (user's words): "ashish@prossimatech.com is not able to switch between workspaces … Check it." and "we are using uday everywhere in the website in place of dust…"
- **Date**: 2026-10-22
- **Branch**: `ws-4/org-switch-landing` (worktree `/home/dust/dust-wsswitch`), merged to `main` as PR #326 (merge commit `674cdec`)
- **Fixed point**: `4926b92` (origin/main before) → `e2dad82` (branch head; = `674cdec` content on main)
- **Files**: 16 changed (2 new), **+172 / −45**
- **Deployed**: front-api + front-workers rolled live 2026-10-22 (gate 3/3 → stable → post-deploy → digests match ECR latest → healthz 200 → 0 alarms)
- **Not yet live**: the SPA bundle (static, Hostinger-hosted) — rebuilt tarball at `.scratch/UPLOAD-ME-uday-674cdec-FLAT.tar.gz`, awaiting the operator's upload

## What was asked / what was done

Ashish reported — live — that switching workspaces from the profile picker
does not work: clicking an org-backed workspace (avanish.upadhyay / ashish)
runs a full AuthKit round trip and lands back on the same workspace. This is
the second workspace-switch bug in two days (the bhatt@ one, fixed live on
2026-10-21, was missing membership data — no code involved).

Diagnosis: a throwaway WorkOS user completed a real password-grant
authentication against this environment's AuthKit and the resulting access
token was decoded — **AuthKit mints no `https://dust.tt/workspaceId` claim**
(claims are only `iss/sub/sid/jti/auth_time/client_id/org_id/role(s)/
permissions`). The WorkOS callback therefore stores `workspaceId: undefined`
in the session cookie, and `performLogin`'s final landing fell back to
`u.workspaces[0]` — the user's **first** workspace — on every organization-
scoped login, regardless of which organization was just authenticated.
Only switches into ws1 ever landed correctly, and only by accident of
`WorkspaceResource.fetchByModelIds`' unordered `findAll` (Postgres returns
id order → ws1 first for every user).

Fix: the landing now prefers the workspace tied to the organization the
user actually authenticated into. Same PR carries the last visible-Dust
branding sweep: sparkle's inline `DustLogo`/`DustLogoSquare` components on
auth/onboarding/share surfaces now render the Uday mark.

## Walkthrough

### `front/lib/api/login.ts` (+39/−2, two hunks)

**Hunk 1 — the landing call site** (end of `performLogin`):

```diff
   return {
     kind: "redirect",
     url: buildPostLoginUrl(
-      targetWorkspace?.sId ?? u.workspaces[0].sId,
+      pickPostLoginWorkspaceId({
+        targetWorkspaceId: targetWorkspace?.sId,
+        sessionOrganizationId: session.organizationId,
+        workspaces: u.workspaces,
+      }),
       redirectOptions
     ),
   };
```

- **Code**: the previously inline `??` chain becomes a call to a new pure
  helper fed three inputs: the explicitly-resolved target workspace sId
  (set by the JWT-claim path, the SSO enterprise flow, or invite/domain
  join), the session's WorkOS `organizationId` (stored in the session
  cookie by the callback from the token's `org_id`), and the user's
  workspaces as rendered by `getUserWithWorkspaces` (each carries
  `sId` + `workOSOrganizationId`).
- **Logic**: the invariant the login flow must hold is "after an
  organization-scoped authentication, a member of that organization's
  workspace lands in it". The old line only knew the explicit target and an
  arbitrary first element; with the claim absent from AuthKit tokens the
  second-best signal for "which workspace did the user pick?" is precisely
  the session's organizationId.
- **Technical**: no new I/O — all three inputs are already in memory at
  this point. Behavior changes ONLY for sessions that have an
  `organizationId` matching one of the user's workspaces and no explicit
  target; plain password logins without org scope and non-org users take
  the unchanged first-workspace fallback.

**Hunk 2 — the new exported helper**:

```diff
+export function pickPostLoginWorkspaceId({
+  targetWorkspaceId,
+  sessionOrganizationId,
+  workspaces,
+}: {
+  targetWorkspaceId?: string;
+  sessionOrganizationId?: string | null;
+  workspaces: Pick<LightWorkspaceType, "sId" | "workOSOrganizationId">[];
+}): string {
+  if (targetWorkspaceId) {
+    return targetWorkspaceId;
+  }
+  if (sessionOrganizationId) {
+    const orgWorkspace = workspaces.find(
+      (w) => w.workOSOrganizationId === sessionOrganizationId
+    );
+    if (orgWorkspace) {
+      return orgWorkspace.sId;
+    }
+  }
+  return workspaces[0].sId;
+}
```

- **Code**: pure function, three-branch priority: explicit target →
  first workspace whose `workOSOrganizationId` equals the session org →
  `workspaces[0]`.
- **Logic**: keeps the previous semantics layered on top rather than
  replacing them — an explicit target still always wins (SSO-enforcement
  and join flows depend on it); the org match is a refinement of the
  fallback only.
- **Technical**: exported (not module-private) solely so the unit test can
  exercise it without mocking `performLogin`'s heavy dependency graph. The
  `workOSOrganizationId` field is optional/nullable on `LightWorkspaceType`,
  hence the loose equality against `sessionOrganizationId` — a workspace
  with no org can never match a non-null org id, which is the desired
  behavior.

### `front/lib/api/login.test.ts` (new, +71)

- **Code**: three cases — explicit target wins; org match (both orders);
  fallbacks (no org, unknown org, null org).
- **Logic**: pins the priority contract the bug violated, so the claim-less
  AuthKit behavior can't silently regress to first-workspace-only again.
- **Technical**: builds minimal `LightWorkspaceType` literals (no DB, no
  factories — `segmentation: null`, `sharingPolicy: "workspace_only"`);
  imports vitest functions explicitly (front tsconfig has no test globals).
  Runs in 142 ms inside the standard front suite.

### `front/components/UdayBrand.tsx` (new, +25)

- **Code**: two components, `UdayLogo` and `UdayLogoSquare`, each an `<img>`
  of `/static/landing/logos/uday/Uday_LogoSquare.svg` with the incoming
  `className` appended plus `object-contain`, `alt="Uday"`,
  `draggable={false}`.
- **Logic**: the sparkle package's `DustLogo`/`DustLogoSquare` draw Dust's
  brand inline; this deployment is white-labeled, so visible marks must
  render Uday. The SVG is the same asset the email layout
  (`_layout.tsx`), push notifications (`useSetupNotifications`) and the
  PDF footer already reference — one mark everywhere.
- **Technical**: `object-contain` centers the square mark inside the wide
  wordmark slots (`h-8 w-32`, `h-[20px] w-[80px]`) — the previous sparkle
  components letterboxed the same way, so box geometry and layout are
  unchanged at every site. No wide Uday wordmark asset exists (only the
  1024² SVG + PNG renders), so a true wordmark replacement is impossible
  today; the square mark is the established brand surface.

### 13 component files (+38/−43 total)

`MaintenancePage`, `EmailVerificationFlow`, `JoinPage`, `InviteChoosePage`,
`CheckoutPage`, `VerifyPage`, `TrialPage`, `email/ValidationPage`,
`NoWorkspacePage`, `TrialEndedPage`, `LoginErrorPage`,
`PublicInteractiveContentHeader`, `ProfileOnboardingSteps`.

- **Code**: mechanical per file — `<DustLogo…>` → `<UdayLogo…>`,
  `visual={DustLogo…}` → `visual={UdayLogo…}`, the sparkle import loses the
  two names, `import { UdayLogo, UdayLogoSquare } from "@app/components/UdayBrand";`
  is added. Biome autofixed ordering/formatting (13 files "Fixed").
- **Logic**: every user-visible Dust mark on auth/onboarding/share/error
  surfaces becomes Uday; the invisible identifier uses (`DustError`,
  `isDustProvidedSkill`, `DustMcpServerSettings`, …) are untouched — they
  are code, not branding.
- **Technical**: text audit (before this change) confirmed quoted UI
  strings carry zero remaining visible "Dust" — `PRODUCT_NAME = "Uday"`
  (`front/lib/product.ts`, 62 usages) had already absorbed the copy; the
  logo components were the last visible surface. Files that used only one
  of the two components ended with a one-name import (biome/tsgo clean).

## Architecture impact

```mermaid
flowchart LR
  subgraph Picker["SPA — WorkspacePicker.tsx (unchanged)"]
    click["org item click"] --> login["GET /api/workos/login?organizationId=…"]
  end
  login --> hl["handleLogin (front-api)"]
  hl --> ak["AuthKit hosted login"]
  ak -->|code + org_id, NO workspace claim| cb["handleCallback"]
  cb --> cookie["session cookie {organizationId, workspaceId: undefined}"]
  cookie --> pl["performLogin (front/lib/api/login.ts)"]
  pl --> pick["pickPostLoginWorkspaceId"]
  pick -->|NEW: org match| land["/w/&lt;org's workspace sId&gt;"]
  pick -.->|fallback unchanged| first["/w/&lt;workspaces[0]&gt;"]
```

- **Layers touched**: `front/lib/api/login.ts` is shared auth plumbing —
  consumed by `front-api/routes/workos/[action].ts` (`handleCallback`) and
  region-redirect re-entry; the SPA is untouched (the picker already routes
  org items through the login URL).
- **Consumers whose behavior shifts**: any user completing an
  organization-scoped AuthKit login now lands on that organization's
  workspace instead of their first workspace. This includes the
  enterprise/SSO branch NOT at all (it sets `targetWorkspace`, priority 1,
  unchanged) and plain non-org logins not at all (no `organizationId` →
  unchanged).
- **Deploy order**: code shipped in the front-api/front-workers images via
  the standard gate (migrations unaffected — no schema change). The SPA
  branding is inert until the static bundle is uploaded to Hostinger; there
  is no coupling between the two artifacts.
- **No API surface, schema, or env changes.** `pickPostLoginWorkspaceId` is
  exported for tests but is app-internal.

## Pros and cons

| Pros | Cons |
| --- | --- |
| Root-cause fix at the only decision point (landing), ~40 lines, no new I/O, no schema/env changes | The underlying gap remains: AuthKit tokens genuinely lack a workspace claim, so the landing still depends on the session `organizationId` → workspace `workOSOrganizationId` join staying correct (it is maintained by `createMembership` → `updateWorkOSMembershipRole` and workspace/org linking) |
| Priority layering preserves every existing flow (SSO, invites, domain join, plain login) byte-for-byte | If a user is a WorkOS member of an org whose Dust workspace they are NOT a Dust member of, they now land on that workspace and get the honest 401 ("Only users of the workspace…") instead of silently landing on their first workspace — arguably better, but a behavior change for that edge |
| Helper is pure and unit-tested; the regression (which shipped to prod invisibly because ws1 is everyone's first workspace) is now pinned by tests | UdayLogo renders a square mark inside wordmark-sized boxes (no wide Uday wordmark asset exists) — visually a centered icon where Dust's wide logo was |
| Branding swap reuses the ONE Uday SVG already referenced by email/notifications/PDF footer — one mark, zero new assets | 17 render sites changed mechanically; a future sparkle rename of DustLogo/DustLogoSquare would now surface as unused-import churn in these files (no runtime risk) |
| Images rolled behind the standard 3-task migration gate; zero alarms post-roll | Two deploys now diverge: API fix is live, SPA bundle ships only on the operator's Hostinger upload — until then users see the fix but old branding |

## Risks & follow-ups

1. **AuthKit dashboard claim (optional hardening, operator)**: if WorkOS
   AuthKit is ever configured to mint a `https://dust.tt/workspaceId`
   custom claim (org external_id), priority 1 makes the app honor it
   automatically — no code change needed. Not required after this fix.
2. **Region-redirect path**: the callback's cross-region bounce preserves
   `organizationId`; on the target region the login re-runs and hits the
   same helper. This deployment is single-region-effective (the D6 alias
   guard treats us-central1 stamps as local), so the path is theoretical —
   noted, not exercised.
3. **SPA upload owed**: `.scratch/UPLOAD-ME-uday-674cdec-FLAT.tar.gz`
   (94 MB, flat — extraction into `public_html` IS the deploy; includes the
   host-split `.htaccess`). Until uploaded, users still see Dust logos on
   auth pages. The old favicon-cache caveat does not apply (SVG URLs
   unchanged, only HTML/JS references).
4. **bhatt@ role**: added as `user` on 2026-10-21 (least privilege); promote
   via Members UI if needed.

## Verification

- **Claim probe (diagnosis)**: throwaway verified WorkOS user + org
  membership + password grant → `organization_selection_required` → org-
  selection grant → decoded access token: no `https://dust.tt/workspaceId`
  claim. Probe user deleted afterwards (DELETE 200).
- **DB sanity**: all three of ashish's memberships active (ws1/ws2/ws5,
  role admin); subscriptions for ws1 (PRO_PLAN_120), ws2 (PRO_PLAN_120),
  ws5 (FREE_UPGRADED_PLAN) all active with `canUseProduct=true` — no data
  blocker; the landing bug was the sole cause.
- `npx vitest --run lib/api/login.test.ts` → **3/3 passed** (twice: before
  and after the vitest-import fix).
- `npx tsgo -p front/tsconfig.json --noEmit` → **EXIT:0** (run twice — once
  caught the missing vitest import as TS2593/TS2304, fixed, re-run clean).
- `npx biome check` on all 16 touched files → clean (after `--write`
  applied import ordering).
- CI on PR #326: tsgo (both) pass, format-check pass, react-doctor pass
  89/100, danger pass — merged.
- build-aws on the merge push: resolved exactly `front-api` +
  `front-workers`, both pushed.
- `deploy_gate.sh deploy front-api front-workers` → core/connectors/front
  migrate all exit 0 → both services rolled → services-stable → post-deploy
  front-migrate exit 0 → `DEPLOY COMPLETE` (first attempt hit a transient
  host-network "Could not connect to the endpoint URL" mid-front-migrate;
  the orphan task was already gone, gate re-run clean).
- Post-deploy: running container digests match ECR `latest` **by container
  name** (front-api `3340ee3d…`, front-workers `23a2db9b…`; the `[0]`
  digest is the firelens sidecar — the documented ordering trap).
  `https://api.prossimatech.com/api/healthz` → **200**;
  `GET /api/workos/login?organizationId=org_01M0SBWEAFFZ4NPYN92EA6RJ05` →
  **307** to AuthKit; CloudWatch: **zero** non-OK alarms.
- SPA build: `npm run build:app` (NODE_OPTIONS 6 GB heap,
  `VITE_DUST_API_URL` baked from `.github/configs/us-central1/.env.prossima`)
  → exit 0 in ~51 s; dist verified (UdayBrand chunk present, uday host
  baked, zero `app.prossimatech.com` refs, `static/landing/logos/uday/`
  assets included, `.htaccess` copied) → flat tarball built.
- Not run: an end-to-end click-through of a real user's org switch (needs
  live user credentials) — the operator can verify ashish's switch on the
  now-deployed code; the landing logic itself is pinned by the unit test.
