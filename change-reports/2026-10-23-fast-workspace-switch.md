# Change report — instant workspace switches (PR #327)

- **Task** (user's words): "Switching workspaces is too slow, what is the reason behind this" then "I want to make it fast… without any changes into architecture"
- **Date**: 2026-10-23
- **Branch**: `ws-4/fast-switch`, merged as PR #327 (`9ccca89` on main)
- **Fixed point**: `674cdec` → `4e21468`
- **Files**: 3 changed, **+51 / −19**
- **Deployed**: front-api + front-workers rolled live 2026-10-23 (gate 3/3 → stable → post-deploy; digests match ECR latest; 0 alarms)
- **SPA**: rebuilt with the fast picker — `.scratch/UPLOAD-ME-uday-9ccca89-FLAT.tar.gz` (94 MB) awaiting operator upload; the previous tarball (`674cdec`) was superseded and deleted

## What was asked / what was done

Diagnosis first (see the 2026-10-22 latency measurements): the app answers
in ~18–23 ms while every WorkOS API call costs ~250 ms (Sydney→US) and the
AuthKit hosted-login hop ~0.4–0.8 s per page. Org-backed workspace switches
paid: an uncached `listConnections` on the click (~250 ms), the AuthKit
round trip (~1.5–3 s), the token exchange (~250 ms), and up to ~500 ms of
cold-cache membership lookups on landing. The ask was to make switching
fast without architectural changes — so three contained cuts inside the
existing topology, keeping SSO semantics for the only case that needs them.

## Walkthrough

### `front/components/WorkspacePicker.tsx` (+20/−9, two hunks)

```diff
   const directWorkspaces = (user.workspaces ?? []).filter(
     (ws) => !orgExternalIds.has(ws.sId)
   );
+  const workspaceBySid = new Map(
+    (user.workspaces ?? []).map((ws) => [ws.sId, ws])
+  );
```

```diff
             onClick={async () => {
               if (org.externalId && org.externalId !== workspace.sId) {
                 if (onSelectOrganization) {
                   onSelectOrganization(org.id);
-                } else {
-                  await router.push(
-                    `${config.getApiBaseUrl()}/api/workos/login?organizationId=${org.id}`
-                  );
+                  return;
+                }
+                const target = workspaceBySid.get(org.externalId);
+                if (!target || target.ssoEnforced) {
+                  await router.push(
+                    `${config.getApiBaseUrl()}/api/workos/login?organizationId=${org.id}`
+                  );
+                } else {
+                  await router.push(`/w/${org.externalId}/`);
                 }
               }
             }}
```

- **Code**: the org-item click now looks up the org's workspace
  (WorkOS `externalId` == Dust workspace sId by construction, maintained by
  `getOrCreateWorkOSOrganization`). Known workspace + not SSO-enforced →
  plain client-side navigation to `/w/<sId>/`; SSO-enforced or unknown →
  the previous org-login URL. The `onSelectOrganization` override-hook path
  keeps its original behavior (now with an explicit early return).
- **Logic**: workspace access is resolved from the **membership** in
  `Authenticator.fromSession` (session `organizationId` is not consulted on
  `/w/*` routes — verified while fixing #326), so a session may open any
  workspace it holds a membership in without re-authenticating. SSO
  enforcement is the one reason a workspace genuinely needs the org-scoped
  AuthKit flow; that gate is preserved verbatim.
- **Technical**: zero requests added; the `Map` is built per render from
  data `/api/user` already returns (`ssoEnforced` ships on every workspace
  entry). Consistency risk accepted: after a direct switch the session
  cookie's `organizationId` still names the previous org — its only
  consumers are `/api/user`'s `selectedWorkspace` hint (no SPA consumer —
  grepped) and the enterprise branch of `performLogin` (fires only on real
  SSO logins, which re-establish the org anyway). Identical to how
  org-less workspaces and the gmail user already switch, so this is
  established runtime behavior, not a new class.

### `front-api/routes/workos/[action].ts` (+23/−10)

```diff
+const getActiveConnectionIdForOrg = cacheWithRedis(
+  async (orgId: string) => {
+    const connections = await getWorkOS().sso.listConnections({
+      organizationId: orgId,
+    });
+    const connection =
+      connections.data.length > 0
+        ? connections.data.find((c) => c.state === "active")
+        : undefined;
+    return connection ? connection.id : null;
+  },
+  (orgId: string) => `workos-active-connection-${orgId}`,
+  { ttlMs: 6 * 60 * 60 * 1000 }
+);
```

…used inside `handleLogin` in place of the inline, uncached
`listConnections` call (closing its `TODO(workos)`).

- **Code**: module-scoped `cacheWithRedis` wrapper returning the active
  connection id or `null`; 6 h TTL; redis cache (same `REDIS_CACHE_URI`
  the role/seats caches use).
- **Logic**: the authorization URL carries `organizationId` regardless, so
  `connectionId` is a pinning optimization, not an auth decision — a stale
  "none" only means an SSO org gets AuthKit's org-scoped flow (which still
  enforces the org) instead of the pinned connection until the TTL lapses.
  `null` IS cached (default `cacheNullValues: true`) — the common
  no-connection case is the one that must be cheap.
- **Technical**: −250 ms per org-click once warm; cold fill pays the single
  WorkOS call. Risk: an operator adding an SSO connection to an org takes
  ≤6 h to be honored on the pinning path; invalidation hook (WorkOS webhook
  → DEL) deliberately left out as over-engineering for this deployment.

### `front/lib/api/workos/organization_membership.ts` (+8/−2)

```diff
-// Cache TTL for WorkOS organization memnbership data (1 hour)
-const WORKOS_ORG_CACHE_TTL_MS = 60 * 60 * 1000;
+// Cache TTL for WorkOS organization membership data. …
+const WORKOS_ORG_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
```

- **Code/Logic**: comment-carrying constant change, 1 h → 24 h.
- **Technical**: this cache feeds `getUserWithWorkspaces` (the picker AND
  every login landing). A cold miss costs ~500 ms (1× listOrganization-
  Memberships + N× getOrganization, concurrent). Every membership write the
  app performs already calls `invalidateWorkOSOrganizationsCacheForUserId`;
  residual risk is a WorkOS-dashboard/SCIM-side change taking up to 24 h to
  surface in the picker — none exists in this deployment (no SCIM).

## Architecture impact

```mermaid
sequenceDiagram
  participant U as User (picker)
  participant SPA as SPA
  participant API as api.prossimatech.com
  participant AK as AuthKit (US)
  participant WOS as api.workos.com (US)
  Note over U,SPA: Before: every org switch
  U->>SPA: click org workspace
  SPA->>API: GET /api/workos/login?organizationId (listConnections ~250ms)
  API->>AK: 307 -> hosted login (~0.4-0.8s x hops)
  AK-->>API: callback (token exchange ~250ms)
  API-->>SPA: 302 /w/<sId> (cold-cache lookups up to ~500ms)
  Note over U,SPA: After (non-SSO org workspace = this deployment)
  U->>SPA: click org workspace
  SPA->>SPA: router.push /w/<sId> — no network auth hop
```

- **Layers touched**: one SPA component, one front-api route, one cache
  constant. No schema, env, or API-surface changes. `front-workers` ships
  the same image (shared lib) but uses none of the changed paths.
- **Behavior shift**: org-item switches are navigations; the WorkOS chain
  now runs only on real logins (sign-in, SSO-enforced targets, unknown
  orgs) and real SSO pinning.

## Pros and cons

| Pros | Cons |
| --- | --- |
| Every switch in this deployment becomes a client-side navigation (~1–2 s total, was 2.5–6 s); no region, hosting, or auth-topology change | After a direct switch the session's `organizationId` names the previous org until the next real login (cosmetic today — no consumers; a future feature reading it would need to know) |
| SSO-enforced workspaces keep the full org-scoped re-auth — the security semantics are gated on the same flag the signup flow uses | An SSO connection added later takes ≤6 h to be honored on the login pinning path (no webhook invalidation) |
| Removes the per-click WorkOS tax even where the login flow is still used (260 ms → 23 ms in-region, measured) | WorkOS-side membership changes surface in the picker up to 24 h late (no SCIM/dashboard churn in this deployment) |
| Picker guard (`!target || target.ssoEnforced`) means unknown externalIds degrade to the previous behavior, never to a 404 | Two artifacts diverge until upload: API caches are live; the instant switch needs the new SPA bundle |

## Risks & follow-ups

1. **Upload owed**: `.scratch/UPLOAD-ME-uday-9ccca89-FLAT.tar.gz` — the
   fast picker (and the Uday logos from #326) ship with it.
2. **Website-wide speed, honest inventory** (no architecture change): the
   API is 20 ms-class in-region and assets are immutable-cached with
   hashed names via the host-split `.htaccess`; remaining perceived weight
   is (a) the one-time AuthKit hop on real logins — inherent to WorkOS,
   (b) first-load asset download from Hostinger's CDN — operator could
   enable Hostinger's CDN/caching tiers if first loads feel slow, (c) the
   SPA's workspace-context fetch waterfall after landing (~1–2 s) — the
   next contained lever would be prefetching candidate workspaces' context
   when the picker opens (SWR prefetch, front-end only).
3. **LLM/agent latency is unaffected** — this work is auth/navigation only.

## Verification

- `npx tsgo -p front/tsconfig.json --noEmit` → EXIT:0; `npx tsgo -p
  front-api/tsconfig.json --noEmit` → EXIT:0; biome clean on all 3 files.
- CI on PR #327: all checks pass after the `documentation-ack` label
  (Danger rule for `front-api/routes/**` changes); react-doctor 100/100.
- build-aws on merge `9ccca89`: front-api + front-workers pushed.
- `deploy_gate.sh deploy front-api front-workers` → 3/3 gate → roll →
  stable → post-deploy ("1 family run, 1 skipped" = connectors-migrate
  correctly held back) → digests match ECR latest **by container name** →
  0 non-OK alarms.
- In-region timing (AU bastion, post-deploy): login 307 = 479 ms first
  call (cache fill) then **23/23/24/21 ms** (cache hit; healthz baseline
  19–24 ms). Pre-change the same route measured **256–266 ms** on every
  call. (External curl from a non-AU host reads ~1.3 s even for healthz —
  WAN RTT, not server time.)
- SPA rebuild from `9ccca89`: exit 0; bundle contains the
  `ssoEnforced`-based picker logic and the #326 branding; flat tarball
  built and verified (uday host baked, zero `app.prossimatech` refs).
- Not run: end-to-end click-through of a switch (needs the operator's
  browser) — expected ~1–2 s; the mechanism (membership-based access on
  `/w/*`) is the one already exercised by the org-less workspaces.
