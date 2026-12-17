# Datadog removal 6/7 — browser / SPA / extension / marketing purge (#392)

## Header

| | |
|---|---|
| Task | User: *"Firstly remove data dog completely-- its not used by us- we do not need it.."* — this report covers the browser-side leg, ticket #392 of epic #386. The infrastructure leg (#389) and the database leg (#390) have their own reports. |
| Date | 2026-12-16 (work ran 2026-12-15 evening → 2026-12-16 early) |
| Branch | `ws-4/datadog-removal-392-browser` in worktree `/home/dust/dust-dd392` — PR **#546** (open for review, not merged) |
| Range | `cb3cf830a6..1885d0c8ba` — fixed point is `origin/main` at the merge of #543 (the commit before the first change); two commits: `20e0330688` (the removal) and `1885d0c8ba` (review fixes) |
| Files | 78 touched, **+539 / −884** (4 deleted outright, 3 created outright, 1 renamed at 52 % similarity, 70 modified) |
| State | Nothing applied to production. No deploy is needed for the user-visible part until the SPA is re-uploaded (see follow-ups). |

## What was asked / what was done

**Asked.** Remove Datadog completely from the Uday platform. Ticket #392 scopes the browser half: the SPA's browser-logs/RUM initialization, the browser extension's init on all platforms, the marketing site's logger and RUM script, the `@datadog/browser-logs` dependencies, the `NEXT_PUBLIC_DATADOG_*` build-time configuration flowing through Dockerfiles and workflows, and the deploy-spa sourcemap-upload step — with the platform "visually and functionally identical for end users".

**Done.** Every piece of Datadog wiring that ran in a browser, or configured a build to make it run, is deleted: 861 lines removed in the first commit. The browser logger keeps its pino-shaped API (`logger.error({ err }, "msg")`) so the 21 call-site files change by one identifier each. Four Datadog-only leftovers outside the ticket's literal list were found and removed too (CORS trace headers, sandbox egress hosts, a Firefox optional data-collection permission, a cost-topology node). The second commit answers a two-axis review: a tripwire test so a future upstream merge cannot bring the wiring back unnoticed, two comments that overstated history, and one idiom regression I had introduced.

**Not in this change, on purpose.** Product content that merely names the vendor (the Datadog MCP-server catalog entry, Slack fixtures, "Trusted by Datadog" marketing, the `dd-privacy-mask` class of the app's own privacy mode), 8 poke admin deep-links into the Datadog log explorer (own small PR), and all documentation (#393).

## Walkthrough

Reading order follows the data: what loaded in the browser → how it was configured at build time → what else referenced it.

### 1. SPA (`front-spa/`)

**`front-spa/index.html` — hunk 1 (RUM loader removed)**

```diff
     <link rel="preload" href="/static/fonts/GeistVariable.woff2" as="font" type="font/woff2" crossorigin />
-    <!-- Datadog RUM (Real User Monitoring) -->
-    <script>
-      (function (h, o, u, n, d) { … })(
-        window, document, "script",
-        "https://www.datadoghq-browser-agent.com/eu1/v6/datadog-rum.js",
-        "DD_RUM"
-      );
-    </script>
   </head>
```

- **Code:** a 22-line inline snippet that created `window.DD_RUM` and inserted a `<script src="https://www.datadoghq-browser-agent.com/eu1/v6/datadog-rum.js">` before the first other script.
- **Logic:** this is the one piece of Datadog that *did* run for every visitor in production — the download happened unconditionally, whether or not the SDK was later initialized.
- **Technical:** removes one third-party request and a third-party origin from every page load. Content-Security-Policy-wise the SPA is static hosting, so there was no CSP entry to adjust.

**`front-spa/src/lib/initDatadog.ts` — deleted (113 lines)**

- **Code:** exported `initDatadogForSpa()` and `initDatadogRUM()`. Both read `import.meta.env.VITE_DATADOG_CLIENT_TOKEN` and **returned early when it was empty**; otherwise `datadogLogs.init({ site: "datadoghq.eu", forwardErrorsToLogs: true, … })` and `window.DD_RUM.init({ … })` with a `beforeSend` that redacted `.dd-privacy-mask` targets.
- **Logic:** the guarded init is why nothing was ever *sent* in this deployment: `VITE_DATADOG_CLIENT_TOKEN` is mapped from `NEXT_PUBLIC_DATADOG_CLIENT_TOKEN` at build time, which is absent from `.github/configs/*/.*` and from every local env file (key names checked, values never read), and no `DD_CLIENT_TOKEN` repo secret exists.
- **Technical:** nothing else imported this module. The `dd-privacy-mask` redaction in `beforeSend` is gone with it; the class itself still drives the app's own privacy blur (`front/styles/global.css:243`, `.privacy-mask-enabled .dd-privacy-mask`), which never depended on Datadog.

**`front-spa/src/app/main.tsx` — hunk 1**

```diff
-import { initDatadogForSpa, initDatadogRUM } from "@spa/lib/initDatadog";
…
-// Initialize Datadog before rendering
-initDatadogForSpa();
-initDatadogRUM();
-
 ReactDOM.createRoot(document.getElementById("root")!).render(
```

- **Code:** two init calls and their import removed; `createRoot().render()` is now the first thing the entry module does.
- **Logic:** with no SDK there is nothing to initialize "before rendering".
- **Technical:** strictly less work before first render; the removed calls were no-ops in production anyway (early return).

**`front-spa/vite.config.ts` — hunk 1 (alias retargeted, comment fixed)**

```diff
-        // Logger: redirect server-side pino logger to browser-safe Datadog logger
+        // Logger: the server-side pino logger becomes the browser-safe console logger
           find: "@app/logger/logger",
-            "../front/logger/datadogLogger.ts"
+            "../front/logger/clientLogger.ts"
```

- **Code:** the build-time alias `@app/logger/logger` → browser logger now points at `clientLogger.ts`.
- **Logic:** the alias is **kept on purpose**. `front` code that runs in the browser imports `@app/logger/logger` (the pino logger); without the alias Vite would bundle pino into the SPA. The ticket's wording "webpack alias gone" is met in intent — its Datadog target is gone — not literally, and the PR says so.
- **Technical:** a dangling alias target would fail the Vite build (`resolve` error), so this hunk must land in the same commit as the logger rename. It did.

### 2. Browser extension (`extension/`)

**`extension/platforms/chrome/main.tsx`, `firefox/main.tsx`, `front/main.tsx` — init blocks removed**

```diff
-import { initDatadogLogs } from "@app/logger/datadogLogger";
-import { datadogLogs } from "@datadog/browser-logs";
-import browser from "webextension-polyfill";        // firefox only
…
-if (process.env.DATADOG_CLIENT_TOKEN) {
-  initDatadogLogs({ clientToken: process.env.DATADOG_CLIENT_TOKEN, service: "uday-chrome-extension", … });
-  datadogLogs.setGlobalContext({ extensionVersion: …, commitHash: … });
-}
```

- **Code:** on each platform the entry module no longer initializes the logs SDK or sets global context. Firefox's version additionally asked `browser.permissions.contains({ data_collection: ["technicalAndInteraction"] })` first and only initialized on consent — the `webextension-polyfill` import there existed for that check alone and is removed.
- **Logic:** remove the product, not just its configuration; the consent check is meaningless without the thing it gated.
- **Technical:** `webextension-polyfill` is still used by `platforms/firefox/services/platform.ts` and `background.ts`, so the dependency stays; only this file's import was dead.

**`extension/platforms/{chrome,firefox,front}/webpack.config.ts` — 3 hunks each**

```diff
-  if (!isDevelopment && !process.env.DATADOG_CLIENT_TOKEN) {
-    throw new Error("❌ DATADOG_CLIENT_TOKEN=… must be set when building for production or release.\n" + …);
-  }
…
-          "../../../front/logger/datadogLogger.ts"
+          "../../../front/logger/clientLogger.ts"
…
-        DATADOG_CLIENT_TOKEN: process.env.DATADOG_CLIENT_TOKEN || "",
-        DATADOG_ENV: isDevelopment ? "dev" : "prod",
```
(front's config has only the last two hunks — it never had the throw)

- **Code:** the guard that made every non-development build fail without a token is gone; the `@app/logger/logger` alias is retargeted; two `EnvironmentPlugin` entries are dropped.
- **Logic:** the guard enforced a prerequisite of a feature that no longer exists. With no client token in this deployment it means **no production or release extension bundle could be built at all**.
- **Technical:** `EnvironmentPlugin` fails the build when a listed key is absent, so removing the entries is required, not cosmetic. Verified by a local `package:chrome:release` build (see Verification).

**6 manifests — `extension/platforms/{chrome,firefox}/manifests/manifest.{development,production,release}.json` — CSP host removed**

```diff
-    "extension_pages": "script-src 'self'; object-src 'self'; connect-src 'self' https://browser-intake-datadoghq.eu https://uday.prossimatech.com/ …
+    "extension_pages": "script-src 'self'; object-src 'self'; connect-src 'self' https://uday.prossimatech.com/ …
```

- **Code:** `https://browser-intake-datadoghq.eu` removed from `connect-src` in all six.
- **Logic:** the only thing that connected to that origin was the logs SDK.
- **Technical:** the CSP is the browser's enforcement point, so leaving the host would keep an unused egress allowance in the shipped manifest. All six still parse as JSON. A pre-existing oddity is untouched: the CSP lists `https://uday.prossimatech.com/` twice (a rebrand artifact, harmless).

**Firefox `manifest.production.json`, `manifest.release.json` — optional data-collection permission removed** *(found in self-review)*

```diff
       "data_collection_permissions": {
         "required": ["personallyIdentifyingInfo", "authenticationInfo", "websiteContent"],
-        "optional": ["technicalAndInteraction"]
       }
```

- **Code:** Mozilla's data-collection disclosure keeps its three `required` categories and loses the one `optional` category.
- **Logic:** `technicalAndInteraction` was declared optional for exactly one runtime request — the Firefox consent check that gated the SDK. With the SDK gone the declaration describes telemetry that does not exist.
- **Technical:** an optional permission that is never requested has no runtime effect, so removing it cannot break an installed copy; it only makes the store disclosure truthful.

**`extension/global.d.ts` — hunk 1** *(found in self-review)*

```diff
-// Augment webextension-polyfill to include `data_collection`, a Firefox-specific
-// field for built-in data consent permissions not yet in @types/webextension-polyfill.
-declare module "webextension-polyfill" {
-  namespace Permissions { interface AnyPermissions { data_collection?: string[]; } }
-}
```

- **Code:** the module augmentation that taught TypeScript about the `data_collection` permission is deleted; the `ImportMeta.env` augmentation above it stays.
- **Logic:** its only consumer was the removed consent check.
- **Technical:** no remaining code passes `data_collection`, so the typecheck is unaffected.

**`extension/shared/services/browser_auth.ts` — hunk 1; `extension/ui/components/auth/useAuth.ts` — 2 hunks**

```diff
     } finally {
-      datadogLogs.clearUser();
-      datadogLogs.setGlobalContext({ extensionVersion: …, commitHash: … });
       await this.storage.clear();
```
```diff
           setUser(fetchedUser);
-          datadogLogs.setUser({ id: fetchedUser.sId, email: fetchedUser.email });
…
-            datadogLogs.setGlobalContextProperty("workspaceId", ws.sId);
             await platform.storage.set("selectedWorkspace", ws.sId);
```

- **Code:** on login the SDK was told the user id, email and workspace id; on logout it was cleared. All four calls removed.
- **Logic:** identity tagging is telemetry; there is no sink.
- **Technical:** the `finally` block still clears local storage on logout, so the logout path is unchanged. A small privacy gain: the user's email and workspace id are no longer handed to a third-party SDK object, even an uninitialized one.

**`extension/package.json` — hunk 1:** `"@datadog/browser-logs": "^6.13.0"` removed from `dependencies`. Nothing else imports it (verified by grep and by the release build).

### 3. Marketing site (`marketing/`)

**`marketing/pages/_document.tsx` — hunk 1 (RUM script removed, 83 lines)**

```diff
-          <Script id="datadog-rum" strategy="beforeInteractive">
-            {`(function(h,o,u,n,d) { … })(
-               window,document,'script','https://www.datadoghq-browser-agent.com/eu1/v6/datadog-rum.js','DD_RUM')
-             '${process.env.NEXT_PUBLIC_DATADOG_CLIENT_TOKEN || ""}' &&
-               window.DD_RUM.onReady(function() { window.DD_RUM.init({ applicationId: '…', … }) })
-            `}
-          </Script>
```

- **Code:** a `beforeInteractive` Next.js `<Script>` that loaded the RUM bundle from Datadog's CDN and, **only if a client token was baked in**, called `DD_RUM.init` with session replay at 5 % and a `beforeSend` redaction hook.
- **Logic:** like the SPA, the download was unconditional and the init was token-gated. Without a token the script downloaded and did nothing.
- **Technical:** `Script` from `next/script` is still imported and used by the GTM and privacy-mask scripts directly below; only this block goes. The `privacy-mask-init` script right after it is unrelated to Datadog (it toggles `body.privacy-mask-enabled` from localStorage).

**`marketing/pages/_app.tsx` — 2 hunks**

```diff
-const DATADOG_CLIENT_TOKEN = process.env.NEXT_PUBLIC_DATADOG_CLIENT_TOKEN;
-const DATADOG_SERVICE = process.env.NEXT_PUBLIC_DATADOG_SERVICE;
-const COMMIT_HASH = process.env.NEXT_PUBLIC_COMMIT_HASH;
…
-import { initDatadogLogs } from "@marketing/logger/datadogLogger";
…
-if (DATADOG_CLIENT_TOKEN) {
-  initDatadogLogs({ clientToken: DATADOG_CLIENT_TOKEN, env: …, service: `${DATADOG_SERVICE || "front"}-browser`, version: COMMIT_HASH || "" });
-}
```

- **Code:** three build-time constants, the import and the guarded init call removed. `NODE_ENV` stays — the developer-console message below still uses it.
- **Logic:** same token gate as everywhere else.
- **Technical:** the comment above the constants ("avoid destructuring process.env") still applies to `NODE_ENV`; it was not Datadog-specific.

**`marketing/next.config.js` — 3 lines**

```diff
-  `script-src … *.datadoghq-browser-agent.com …`,
-  `script-src-elem … *.datadoghq-browser-agent.com …`,
-  `connect-src … browser-intake-datadoghq.eu …`,
```

- **Code:** `*.datadoghq-browser-agent.com` out of `script-src` and `script-src-elem`; `browser-intake-datadoghq.eu` out of `connect-src`.
- **Logic:** these CSP allowances existed so the browser would accept the two things the hunks above just deleted.
- **Technical:** **deploy order matters here.** The CSP lives in the Next.js server config, the two removed loaders in page components. They ship together in one image, so there is no window where the script is still emitted but blocked — but only because both are in this one change.

**`marketing/global.d.ts` — hunk 1:** the `Window.DD_RUM` declaration removed; `gtag` and `dataLayer` stay.

**`marketing/logger/datadogLogger.ts` (126 lines) → `marketing/logger/clientLogger.ts` (82 lines)**

```diff
-import { datadogLogs } from "@datadog/browser-logs";
-export const IGNORED_LOG_MESSAGES = [ … ];       // only read by beforeSend
-export function initDatadogLogs({ … }) { datadogLogs.init({ site: "datadoghq.eu", … }); }
…
   const call = (level, arg1?, arg2?) => {
+    if (!IS_DEV) return;
     const { message, context } = toMessageAndContext(arg1, arg2);
     const mergedContext = { ...(baseBindings ?? {}), ...(context ?? {}) };
     try {
-      if (IS_DEV) { …console… ; return; }
-      datadogLogs.logger[ddLevel](message ?? "", …);
+      …console…
     } catch { /* Fail-safe: logging must never break the caller. */ }
```

- **Code:** the Datadog import, the ignore-list and the initializer are gone; the `call` function returns early outside development and otherwise writes to the console exactly as the old dev branch did.
- **Logic:** in production the old code forwarded every call to `datadogLogs.logger` — an SDK that was never initialized here. The new code does nothing in production, which is what effectively happened before.
- **Technical — a regression I introduced and then reverted.** The first commit replaced this file with a byte copy of front's logger; front's copy uses `||` plus `eslint-disable` comments where marketing's own file used `??`. The review caught it; the second commit rebuilt the file from marketing's original so the diff against `datadogLogger.ts` is only the Datadog removal. The two packages keep one logger each (they always did — marketing does not alias `front`).

**`marketing/hooks/useNotification.ts`, `marketing/lib/swr/fetcher.ts` — 1 import + call-site identifier each** — mechanical rename `datadogLogger` → `clientLogger`; no other line changes (verified by filtering the diff for non-rename lines: empty).

**`marketing/package.json`:** `"@datadog/browser-logs": "^6.13.0"` removed.

### 4. The browser logger (`front/logger/`)

**`front/logger/datadogLogger.ts` → `front/logger/clientLogger.ts` (rename, 52 % similar)**

```diff
-import { datadogLogs } from "@datadog/browser-logs";
-export const IGNORED_LOG_MESSAGES = [ "ResizeObserver loop …", "ResizeObserver loop limit exceeded", "No activity within" ];
-export function initDatadogLogs({ clientToken, service, env, version, forwardConsoleLogs }) { datadogLogs.init({ … beforeSend: log => !IGNORED_LOG_MESSAGES.some(…) }); }
+/**
+ * Browser-side logger with the same call shape as the server's pino logger, …
+ * It writes to the browser console in development and does nothing in production: there is
+ * no browser telemetry sink, and no third-party script is loaded to provide one (#386).
+ */
 function makeLogger(baseBindings?: LogContext) {
   const call = (level: Level, arg1?: LogArg, arg2?: LogArg) => {
+    if (!IS_DEV) return;
…
-      // In non-dev, forward to Datadog. Datadog supports: debug, info, warn, error. Map trace->debug.
-      datadogLogs.logger[ddLevel](message ?? "", …);
…
-const datadogLogger = makeLogger();
-export default datadogLogger;
+const clientLogger = makeLogger();
+export default clientLogger;
```

- **Code:** the exported surface is unchanged in shape — default export with `trace/debug/info/warn/error/child`, same two-argument convention (`logger.info({ ctx }, "msg")` or `logger.info("msg", { ctx })`), `Logger` type still re-exported from pino. `initDatadogLogs` and `IGNORED_LOG_MESSAGES` are gone; nothing imported them.
- **Logic:** `toMessageAndContext`, `isPlainObject` and the child-logger merge are untouched, so every existing call site keeps its exact console output in development.
- **Technical:** this module reaches the browser only through the Vite/webpack alias above; in the Next.js server build `@app/logger/logger` still resolves to pino. The doc comment deliberately makes no claim about history ("never initialized") — the review showed that claim is true of this deployment's SPA and marketing builds but not of every build (extension builds outside development required the token), so it was removed.

**19 `front` files — one import line and N identifier lines each (mechanical)**

`components/actions/mcp/MCPServerDetails.tsx` (6), `…/create/ConnectMCPServerDialog.tsx` (12), `…/create/CreateMCPServerDialog.tsx` (10), `…/create/SnowflakeKeypairCredentialForm.tsx` (10), `components/agent_builder/AgentBuilder.tsx` (10), `…/capabilities/mcp/utils/formStateUtils.ts` (4), `…/sidekick/tools/getAgentConfig.ts` (4), `…/submitAgentBuilderForm.ts` (24), `components/assistant/conversation/AgentMessage.tsx` (4), `…/actions/VisualizationActionIframe.tsx` (6), `…/interactive_content/ExportContentDropdown.tsx` (4), `components/labs/transcripts/ProviderSelection.tsx` (6), `components/triggers/WebhookSourceSheet.tsx` (6), `hooks/conversations/useConversationSkills.ts` (6), `…/usePostOnboardingFollowUp.ts` (4), `…/useVisualizationRevert.ts` (4), `hooks/useNotification.ts` (4), `lib/swr/fetcher.ts` (6), `lib/swr/notifications.ts` (8).

- **Code / Logic / Technical:** in every one, the change is `import datadogLogger from "@app/logger/datadogLogger"` → `import clientLogger from "@app/logger/clientLogger"` and the matching identifier at about 50 call sites (`clientLogger.error(…)` ×40, `.info(…)` ×8, `.warn(…)` ×5). No call arguments change. `ExportContentDropdown.tsx` additionally called the SDK directly (`datadogLogs.logger.info("Failed to export content as PNG…")`) and now goes through `clientLogger.info(…)` — same message. Verified mechanical: filtering the group's diff for any changed line not containing `datadogLogger`/`clientLogger` yields nothing.

### 5. Other `front` files

**`front/hooks/useDatadogLogs.ts` — deleted (45 lines)** and **`front/components/sparkle/AppRootLayout.tsx` — hunk 1**

```diff
-import { useDatadogLogs } from "@app/hooks/useDatadogLogs";
…
-  useDatadogLogs();
   useSetupNotifications();
```

- **Code:** the hook pushed the signed-in user id and the current workspace id into the logs SDK and RUM on every auth or route change; its only caller was the root layout.
- **Logic:** identity tagging for telemetry, no different from the extension's.
- **Technical:** two fewer `useEffect` subscriptions at the root of the app. `AppRootLayout` still runs `useSetupNotifications` and `useAppHeadSetup`.

**`front/components/UserMenu.tsx` — 2 hunks**

```diff
-import { datadogLogs } from "@datadog/browser-logs";
…
               clearAllDraftsFromUser();
-              datadogLogs.clearUser();
-              window.DD_RUM?.onReady(() => { window.DD_RUM?.clearUser(); });
               window.location.href = `${config.getApiBaseUrl()}/api/workos/logout`;
```

- **Code:** on sign-out the SDK user was cleared before the redirect to the logout endpoint.
- **Logic / Technical:** the redirect and `clearAllDraftsFromUser()` are untouched; only the telemetry bookkeeping goes.

**`front/components/error_boundary/ErrorBoundary.tsx` — hunk 1 (comment only)**

```diff
-    // This will send an error to Datadog RUM + logs so no need to manually log it
+    // Deliberately `console.error` rather than the client logger (GEN8): the
+    // logger is silent in production, and with no browser telemetry sink the
+    // console is the only record of an uncaught client-side error.
     console.error("Uncaught client side error: ", error);
```

- **Code:** the `console.error` call is pre-existing and unchanged; only its justification is rewritten.
- **Logic:** the old comment said the console call was redundant because Datadog got the error anyway. That is no longer true, so the comment now states why this site bypasses the app logger (repo rule GEN8) — routing it through `clientLogger` would erase the only production record, since that logger returns early outside development.
- **Technical:** zero runtime change. It records a deliberate decision so the next reader does not "fix" it into silence.

**`front/config/cors.ts` — hunk 1**

```diff
   "x-csrf-token",
-  // Datadog RUM tracing headers (injected automatically by the browser SDK).
-  "x-datadog-origin",
-  "x-datadog-parent-id",
-  "x-datadog-sampling-priority",
-  "x-datadog-trace-id",
-  "traceparent",
-  "tracestate",
 ] as const;
```

- **Code:** six request headers leave `ALLOWED_HEADERS`, which feeds `isAllowedHeader()` and the API's CORS response.
- **Logic:** the four `x-datadog-*` headers are Datadog's proprietary trace-propagation headers. `traceparent`/`tracestate` are the W3C standard names the same SDK also sent; **nothing else in the monorepo produces them** (grep across `front`, `front-spa`, `extension`, `marketing`, `sparkle`, `connectors`, `core`: only this file and its test). OpenTelemetry is a dependency of `front`'s *server* code only.
- **Technical:** a CORS allowlist entry with no producer is pure surface, so this shrinks what cross-origin callers may send with no functional effect. The first commit kept the two W3C names; the review pointed out the reworded comment gave no reason to, so the second commit removed them. The API reads this list at request time, so it takes effect on the next front-api roll. No client needs a deploy: no client sends these headers.

**`front/config/cors.test.ts` — hunk 1**

```diff
-  it("keeps accepting the browser-SDK tracing headers", () => {
-    for (const header of ["traceparent", "x-csrf-token"]) { expect(isAllowedHeader(header)).toBe(true); … }
+  it("accepts the CSRF header", …);
+  it("rejects the tracing headers the Datadog browser SDK used to send", () => {
+    for (const header of ["traceparent", "tracestate", "x-datadog-origin", …]) {
+      expect(isAllowedHeader(header)).toBe(false);
+      expect(ALLOWED_HEADERS).not.toContain(header);
```

- **Code:** the old test asserted `traceparent` was allowed (its title still said "browser-SDK"); the new pair pins the CSRF header as allowed and all six trace headers as rejected.
- **Logic:** turns the removal into a regression guard rather than just deleting the stale assertion.
- **Technical:** the stale title was one of the review's "false comment" findings.

**`front/config/datadog_guard.test.ts` — new (267 lines)** — *added in the review-fix commit*

- **Code:** five tests. (1) No dependency starting with `@datadog/` in the `dependencies`/`devDependencies`/`peerDependencies`/`optionalDependencies` of `front`, `front-spa`, `extension`, `marketing`, `sparkle`, and no `"node_modules/@datadog/` entry in `package-lock.json`. (2) A recursive scan of those five trees (about 8,000 text files, build outputs skipped) against 13 wiring patterns — SDK import, `datadogLogs`, `datadogLogger`, `DD_RUM`, `DD_LOGS`, `initDatadog*`, the RUM CDN, the two intake hosts, `api.datadoghq.eu`, `NEXT_PUBLIC_DATADOG_`, `VITE_DATADOG_`, `DATADOG_CLIENT_TOKEN`. (3) `.github/workflows`, `.github/actions` and `dockerfiles/*.Dockerfile` against the build-time names (`dd_client_token`, `DD_API_KEY`, `datadog-ci`, …). (4) `front-spa/index.html` has no `<script src="http…">`, and the extension manifests contain no `datadoghq` host. (5) A unit check that the patterns flag wiring and do **not** flag vendor-naming content. A failure prints `file:line — what: text`.
- **Logic:** this fork absorbs upstream changes and upstream still ships this telemetry. Without a tripwire an absorb can restore the `index.html` snippet or a build arg and nobody notices until the SDK is loading for every visitor again. The patterns are deliberately narrow: `mcp.datadoghq.eu`, `app.datadoghq.eu/logs` and `dd-privacy-mask` are product content and must not trip it.
- **Technical:** reads ~8,000 files in about 0.75 s. The file names the wiring it forbids, so it excludes **itself** from its own scan (the one blind spot, stated in a comment). It runs in the main front test shards and in the database-free `vitest.cors.config.mjs` lane. Image builds are checked only for the browser variables, because `dockerfiles/datadog-agent.Dockerfile` is still on `main` until #544 merges. Proven red-first (see Verification).

**`front/vitest.cors.config.mjs` — hunk 1:** `include` gains `config/datadog_guard.test.ts`; the header comment now reads "pure config-guard tests". Mechanical.

**`front/global.d.ts` — 2 hunks:** `Window.DD_RUM` and the `VITE_DATADOG_CLIENT_TOKEN` / `VITE_DATADOG_SERVICE` env typings removed. `gtag`, `dataLayer` and the remaining `VITE_*` stay.

### 6. Cost topology (`front/lib/api/costs/`)

**`topology.ts` — hunk 1**

```diff
-  ecsNode({
-    ecsService: "datadog-agent", label: "datadog-agent", sublabel: "scaled to zero",
-    column: 2, row: 5, description: "Monitoring agent kept defined but not running.",
-    consolePath: ECS_SERVICE_CONSOLE_PATH,
-  }),
```

- **Code:** the poke costs page's architecture diagram loses the `datadog-agent` node.
- **Logic:** the node described an ECS service that is **already destroyed in production** (#389 was applied live on 2026-12-15). Keeping it would show a phantom service; `buildArchitecture` reports services present in the topology but absent from AWS as drift.
- **Technical — ordering.** `main` still contains `infra/aws/datadog_agent.tf` until #544 merges, so for that window Terraform code and this node disagree. Production is the truth the page renders, so the node removal belongs with reality, not with the stale code. The spec reviewer flagged this as "mis-ordered" on the assumption that `main` describes production; it does not yet.

**`allocation.test.ts` — 3 hunks**

```diff
-          serviceName: "prossima-prod-datadog-agent", taskDefinition: definition("datadog-agent", 1),
+          serviceName: "prossima-prod-idle-worker", taskDefinition: definition("idle-worker", 1),
…
-    services: [...LIVE_SERVICES, ecsService({ serviceName: "prossima-prod-datadog-agent", … })],
-    taskDefinitions: [...LIVE_TASK_DEFINITIONS, ecsTaskDefinition({ family: "datadog-agent", … })],
+    services: LIVE_SERVICES.map((service) =>
+      service.serviceName === "prossima-prod-web-session" ? { ...service, desiredCount: 0, runningCount: 0 } : service),
-    expect(node(architecture, "datadog-agent")).toMatchObject({ state: "inactive", … });
+    expect(node(architecture, "web-session")).toMatchObject({ state: "inactive", … });
…
-      "datadog-agent",
```

- **Code:** the "scaled to zero" weight test used the agent as a convenient zero-count service; it now uses a neutral name. The "scaled to zero is inactive" test used the agent too; it now zeroes `web-session` inside `LIVE_SERVICES` (whose task definition is already in the fixture). `"datadog-agent"` leaves the expected `missingServices` list.
- **Logic:** the tests must not depend on a node that no longer exists.
- **Technical:** the assertions themselves are unchanged (state `inactive`, `stateDetail: "Scaled to zero"`); only the subject changes. 42 / 42 pass.

### 7. Sandbox egress policy (`front/lib/api/sandbox/image/`)

**`types.ts` — hunk 1; `network_policy.test.ts` — hunk 1**

```diff
     "*.s3.ap-southeast-2.amazonaws.com",
-    // Datadog EU — sandbox telemetry runs as root
-    "http-intake.logs.datadoghq.eu",
-    "api.datadoghq.eu",
```
```diff
-  // Datadog EU — sandbox telemetry runs as root
-  "http-intake.logs.datadoghq.eu",
-  "api.datadoghq.eu",
```

- **Code:** two hosts leave `PROXY_ONLY_NETWORK_POLICY.allowlist` and its tripwire test's required-entries list.
- **Logic:** upstream instrumented sandboxes to ship telemetry to Datadog EU. Nothing in this fork's sandbox does: the template is `FROM ubuntu:noble-20260210.1` and a search of every sandbox build input (`dockerfiles/sandbox*`, `cli/uday-sandbox`, `web-session`, `egress`, `front/lib/api/sandbox`) for `dogstatsd|dd-agent|DD_API_KEY|DD_LOGS|DD_SITE|8126|datadoghq` returns nothing.
- **Technical:** the policy is attached with `.withNetwork(PROXY_ONLY_NETWORK_POLICY)` in `registry.ts:816` and is what E2B is told at sandbox creation. So the narrowing applies to **new** sandboxes after front-api rolls; live sandboxes keep theirs until they end (they are ephemeral). Removing an allowlist entry can only deny, never grant — the safe direction for an egress policy. The exact-IP-set assertion in the test is untouched (it pins `/32` entries only).

### 8. sparkle (`sparkle/src/lib/`)

**`reportToDatadog.ts` → `reportClientError.ts`**

```diff
-type DDRum = { addError?: (error: unknown, context?: any) => void };
-type DDLogs = { logger?: { error?: (message: string, context?: Record<string, unknown>) => void } };
-export function reportToDatadog(error: unknown, context: Record<string, unknown>) {
-  try { (window as unknown as { DD_RUM?: DDRum }).DD_RUM?.addError?.(error, context); } catch {}
-  try {
-    const ddLogs = (window as unknown as { DD_LOGS?: DDLogs }).DD_LOGS;
-    const message = error instanceof Error ? error.message : String(error);
-    ddLogs?.logger?.error?.(message, context);
-  } catch {}
-}
+/**
+ * Report a client-side error with context to the browser console (never throws).
+ * sparkle has no application logger, so — like the rest of this package — `console` is its sink (GEN8). …
+ * The error is passed as-is so its stack is kept.
+ */
+export function reportClientError(error: unknown, context: Record<string, unknown>) {
+  try { console.error(error, context); } catch { /* Fail-safe: logging must never break the caller. */ }
+}
```

- **Code:** a single function, renamed, that now calls `console.error(error, context)` instead of probing two `window` globals. It also drops the `any` and the two local type aliases.
- **Logic:** the globals were never defined here (RUM was never initialized; the logs SDK's global only exists after `init`), so the old function did nothing. The new one records the error where a developer can see it.
- **Technical — the one intentional behaviour change.** In production, a failed lazy chunk load now produces a `console.error` where before it produced nothing. Invisible to users. The review raised two points, both taken: it logged only `error.message` (dropping the stack the old `addError(error, …)` kept) → now logs the object; and it is a direct `console` call in a repo whose GEN8 says "use the app logger" → the comment records that sparkle has no app logger and that this matches the package's five existing `console.warn` sites.

**`safeLazy.ts` — 4 hunks; `index.ts` — hunk 1:** `reportToDatadog` → `reportClientError` at the four call sites (retry, reload-blocked, reload-skipped, reload) and in the barrel export. Mechanical.

### 9. CI (`.github/`)

**`actions/build-image/action.yml` — 2 hunks**

```diff
-  dd_client_token:
-    description: "Datadog client token"
-    required: false
…
-        # Set the Datadog client token + service name for any front / front-edge build,
+        # front / front-edge builds carry a build date.
         if [[ "$BASE_COMPONENT" == "front" || … ]]; then
-          build_args+=("--build-arg NEXT_PUBLIC_DATADOG_CLIENT_TOKEN=${{ inputs.dd_client_token }}")
-          build_args+=("--build-arg NEXT_PUBLIC_DATADOG_SERVICE=$BASE_COMPONENT")
           build_args+=("--build-arg NEXT_PUBLIC_BUILD_DATE=$(date +%s)")
```

- **Code:** the shared build action loses its Datadog input and the two build args it derived; the build-date arg in the same `if` stays.
- **Logic / Technical:** an action input that no caller passes and a build arg no Dockerfile declares are dead config. Removing an input is safe only together with the three callers below — done in the same commit.

**`workflows/build-aws.yml` — 3 hunks** — job env `DATADOG_CLIENT_TOKEN: ${{ secrets.DD_CLIENT_TOKEN }}` removed; the two `BUILD_ARGS` lines for `NEXT_PUBLIC_DATADOG_CLIENT_TOKEN` / `NEXT_PUBLIC_DATADOG_SERVICE` removed (the `VIRTUOSO_LICENSE_KEY` and `NEXT_PUBLIC_BUILD_DATE` lines in the same block stay); a job-level comment that still named `DD_*_API_KEY` and "DD secrets in three workflows" rewritten (review finding). Two comment phrases also lost their "(Datadog service name, etc.)" parentheticals.

**`workflows/deploy.yml`, `build-canary-image.yml` — 1 line each** — `dd_client_token: ${{ secrets.DD_CLIENT_TOKEN }}` no longer passed to the build action.

**`workflows/package-extension.yaml` — 2 lines** — `DATADOG_CLIENT_TOKEN` and `DATADOG_SERVICE: extension` removed from the packaging job's env. This is the workflow that runs `npm run package:<target>`; without this change it would have kept feeding a variable the webpack configs no longer read.

**`workflows/deploy-spa.yaml` — 2 hunks**

```diff
-          NEXT_PUBLIC_DATADOG_CLIENT_TOKEN: ${{ secrets.DD_CLIENT_TOKEN }}
-          NEXT_PUBLIC_DATADOG_SERVICE: ${{ inputs.app }}-spa
…
-      - name: Upload sourcemaps to Datadog
-        if: ${{ github.ref_name == 'main' }}
-        env: { DATADOG_API_KEY: ${{ secrets.DD_API_KEY }}, DATADOG_SITE: datadoghq.eu }
-        run: |
-          npx --yes @datadog/datadog-ci sourcemaps upload dist/${{ inputs.app }}/assets …
```

- **Code:** two build env vars and the whole sourcemap-upload step removed. The `Remove sourcemaps` step after it stays.
- **Logic:** the upload was the **last workflow consumer of the `DD_API_KEY` secret** — which is why the operator can now delete it. The step already skipped itself when the key was unset.
- **Technical:** the `set -a` → `VITE_*` mapping loop in the build step now maps one `NEXT_PUBLIC_*` variable fewer. Sourcemaps are still generated and then deleted (pre-existing; the review noted it is now build-only-to-delete, left alone as unrelated to Datadog).

### 10. Dockerfiles

**`dockerfiles/front.Dockerfile` — 4 hunks; `dockerfiles/marketing.Dockerfile` — 2 hunks**

```diff
-ARG NEXT_PUBLIC_DATADOG_CLIENT_TOKEN
-ARG NEXT_PUBLIC_DATADOG_SERVICE
-ENV NEXT_PUBLIC_DATADOG_CLIENT_TOKEN=$NEXT_PUBLIC_DATADOG_CLIENT_TOKEN
-ENV NEXT_PUBLIC_DATADOG_SERVICE=$NEXT_PUBLIC_DATADOG_SERVICE
```

- **Code:** the `ARG`/`ENV` pairs removed from the workers-build stage and both Next build stages of the front image, and from the marketing build stage.
- **Logic:** nothing passes these args any more (CI hunks above; `.github/configs/*/.env.*` contain no `DATADOG` key).
- **Technical:** leaving undeclared `--build-arg`s is only a warning, so ordering with CI is not fragile; removing the `ARG`s is what stops the values reaching `npm run build`'s environment. No build-arg consumer remains (grep over all `dockerfiles/*.Dockerfile` for `NEXT_PUBLIC_DATADOG_`: none).

### 11. `core/src/utils.rs` — hunk 1 (doc comment)

```diff
-/// service-tagged. core and oauth run WITHOUT a datadog-agent sidecar
-/// (D8 gave them logs-only datadog), so the sink is this stable structured
-/// log line — the CloudWatch Logs Insights query in `infra/aws/README.md`
-/// ("Readiness probe trends") charts it. connectors mirrors the same
-/// contract through its StatsD client (it HAS the sidecar).
+/// service-tagged. The sink is this stable structured log line — the
+/// CloudWatch Logs Insights query in `infra/aws/README.md`
+/// ("Readiness probe trends") charts it.
```

- **Code:** doc comment on `emit_readiness_probe` only; no code change.
- **Logic:** it described a sidecar and a StatsD client that no longer exist (#389 destroyed the agent; #410 removed StatsD). The README anchor it names still exists (reviewer checked).
- **Technical:** touches a Rust file, so it triggers the `core-fmt` pre-commit hook (passed) and, on merge, a core image rebuild via the path-based build matrix — a comment-only rebuild. Accepted for comment accuracy; noted in Cons.

### 12. Dependencies and lockfile

**`front/package.json`, `extension/package.json`, `marketing/package.json` — 1 line each:** `"@datadog/browser-logs": "^6.13.0"` removed.

**`package-lock.json` — 26 deletions:** the three dependency lines and the `node_modules/@datadog/browser-core` / `node_modules/@datadog/browser-logs` blocks, produced by `npm install --package-lock-only --ignore-scripts --no-audit --no-fund`. Zero `@datadog` mentions remain in the lockfile. Mechanical.

### 13. `AWS_MIGRATION_MANUAL_STEPS.md` — 2 hunks (review fix)

```diff
-- **Why:** `build-aws.yml` reads these. Depot is the build engine; Datadog + Virtuoso are production telemetry/license parity …
-- **Do:** set each (skip Datadog/Virtuoso if not used …
-  gh secret set DD_API_KEY             --body "<datadog api key>"
-  gh secret set DD_CLIENT_TOKEN        --body "<datadog client token>"
…
-`DEPOT_PROJECT_ID` (required); `DD_API_KEY`, `DD_CLIENT_TOKEN`, `VIRTUOSO_LICENSE_KEY` (optional telemetry/license parity); variable
+`DEPOT_PROJECT_ID` (required); `VIRTUOSO_LICENSE_KEY` (optional license parity); variable
```

- **Code:** the B7 and G3 sections no longer instruct creating the two Datadog secrets.
- **Logic:** this change removes the last workflow that read either of them, so the manual would otherwise send operators to create dead secrets. The rest of the manual's Datadog content belongs to #393.
- **Technical:** documentation only.

## Architecture impact

**Where the change sits.** It is confined to the edge between the codebase and third-party browser telemetry: four client bundles (SPA, three extension platforms, marketing), their build pipeline (workflows → action → Dockerfile `ARG`/`ENV` → bundler), and two server-side allowlists that existed to admit Datadog traffic (CORS headers, sandbox egress hosts).

```mermaid
flowchart LR
  subgraph before["Before — every visitor"]
    idx1["front-spa/index.html"] -->|"&lt;script src&gt; unconditional"| cdn["www.datadoghq-browser-agent.com\neu1/v6/datadog-rum.js"]
    doc["marketing/_document.tsx"] -->|"beforeInteractive Script"| cdn
    init1["initDatadogRUM()\n(token-gated)"] -.->|"never ran: no token"| rum["window.DD_RUM"]
    cdn --> rum
    ext["extension main.tsx ×3"] -.->|"never ran: build threw"| ddlogs["datadogLogs"]
    rum -.-> intake["browser-intake-datadoghq.eu"]
    ddlogs -.-> intake
  end
```

```mermaid
flowchart LR
  subgraph after["After — this change"]
    idx2["front-spa/index.html"] --> main["src/app/main.tsx"] --> render["createRoot().render()"]
    logger["front code:\nimport logger from '@app/logger/logger'"] -->|"vite / webpack alias"| cl["front/logger/clientLogger.ts"]
    cl -->|"IS_DEV only"| console["browser console"]
    cl -->|"production"| none["no-op"]
    ml["marketing code"] --> mcl["marketing/logger/clientLogger.ts"]
    mcl -->|"IS_DEV only"| console
  end
```

**Build-time configuration path** (the chain the CI and Dockerfile hunks cut):

```mermaid
flowchart LR
  wf["deploy.yml / build-canary / build-aws\nsecrets.DD_CLIENT_TOKEN"] --> act["actions/build-image\ninput dd_client_token"]
  act --> df["Dockerfile ARG\nNEXT_PUBLIC_DATADOG_CLIENT_TOKEN"]
  df --> env["ENV at npm run build"]
  env --> vite["Vite define / import.meta.env\nVITE_DATADOG_CLIENT_TOKEN"]
  vite --> init["initDatadogRUM()"]
  spa["deploy-spa.yaml\nsecrets.DD_CLIENT_TOKEN"] --> env
  spa -->|"DATADOG_API_KEY"| ddcli["datadog-ci sourcemaps upload"]
```
Every box in that diagram except the generic build stages is deleted by this change.

**Who is affected, and when.**

| Consumer | Shifts behaviour | Takes effect |
|---|---|---|
| SPA visitors | Stop downloading `datadog-rum.js` | Only after the SPA tarball is rebuilt from merged `main` and uploaded to Hostinger (acceptance criterion 4 — not done by merging alone) |
| Marketing site visitors | Stop downloading `datadog-rum.js`; CSP narrower | Next marketing image roll |
| Extension | Release builds possible; no SDK in the bundle | Next `Package Extension` run (and a store re-release if published) |
| Front app (Next) | Nothing visible; logger identifier renamed; CORS allowlist smaller | Next front-api roll |
| Sandboxes | Two Datadog hosts not allowlisted | New sandboxes after the front-api roll |
| CI | `DD_CLIENT_TOKEN` / `DD_API_KEY` secrets unused; `package-extension.yaml` no longer sets Datadog env | Immediately on merge |
| Terraform | Untouched — the `datadog-agent` infra files are #544's | — |

**Deploy order.** No ordering constraints inside this change: every removed producer and its consumer is in the same commit. Relative to #544/#545: independent; both edit `.github/workflows/build-aws.yml` in non-adjacent hunks, so either merge order is clean.

## Pros and cons

**Pros**

- *`front-spa/index.html`, `marketing/_document.tsx`* — the last third-party script that loaded for every visitor is gone: one fewer request, one fewer external origin, no vendor script executing in the page.
- *extension webpack configs* — unblocks production/release extension builds, which could not complete without a token that does not exist in this deployment (verified: a release build now compiles).
- *`clientLogger.ts` rename* — 21 files change by one identifier; no call site had to be rewritten, and the pino-shaped API stays so server and browser code keep sharing the same logging calls.
- *`datadog_guard.test.ts`* — converts a one-time cleanup into an invariant; a future upstream absorb that restores the wiring fails CI with `file:line` instead of shipping.
- *`front/config/cors.ts`* — the allowlist only ever shrinks; six headers with no producer are gone.
- *workflows* — two repo secrets become deletable; `package-extension.yaml` stops passing dead env.
- *Firefox manifests* — the store data-collection disclosure no longer claims an optional telemetry category that nothing collects.

**Cons**

- *`sparkle/src/lib/reportClientError.ts`* — production consoles gain `console.error` lines on chunk-load failures (previously silent). Chosen deliberately; noted as the one behaviour change.
- *`core/src/utils.rs`* — a comment-only edit in a Rust crate forces a core image rebuild through the path-based build matrix.
- *`front/config/datadog_guard.test.ts`* — adds ~0.75 s and ~8,000 file reads to the front test shards; and it must exclude itself from its own scan.
- *`datadog_guard.test.ts` patterns* — narrow by design, so they would not catch a *new* Datadog integration written with different names (e.g. a renamed SDK package). It guards the wiring that existed, not all possible wiring.
- *Logger duplication* — `front` and `marketing` keep one near-identical `clientLogger.ts` each. Pre-existing structure; this change neither created nor removed it.
- *Left behind, knowingly:* `dd-privacy-mask` as a class name (23 sites), the sourcemap build-then-delete step, about a dozen code comments that still mention Datadog (#393), and a duplicated `https://uday.prossimatech.com/` entry in the extension CSP (pre-existing rebrand artifact).

## Risks & follow-ups

1. **Merging does not update the live SPA.** `index.html` on Hostinger still loads the RUM loader until the tarball is rebuilt and uploaded. That is acceptance criterion 4 of #392 and is still owed.
2. **The Datadog API key is still live Datadog-side.** Two deregistered task-definition revisions (`temporal:5`, `temporal:6`) embed it as plain text in otherwise unusable definitions, and the local `.env.aws-prod-d2.local` still carries two `DATADOG_*` entries for the old secret payload. The key must be revoked in Datadog, the org closed, the local entries removed, and the `DD_API_KEY` GitHub secret deleted.
3. **A published extension keeps its old bundle** until a store re-release.
4. **Tripwire blind spot:** the guard file excludes itself. A wiring line added *inside that test file* would not be flagged — an unlikely place, but a real hole.
5. **`main` and production disagree on Datadog until #544 merges.** `infra/aws/datadog_agent.tf`, `dockerfiles/datadog-agent*` and the `datadog-agent` lines in `build-aws.yml` / `test-build-component-resolver.yml` are still on `main`. The tripwire deliberately does not scan those (owned by #544).
6. **Sandbox policy change rides on a browser ticket.** The spec reviewer rightly noted it is production egress config. It is safe by construction (deny-only; nothing in the sandbox uses Datadog), but it means the front-api roll carries a sandbox-policy change. Stated here so it is not a surprise.
7. **Docs debt (#393):** `infra/aws/README.md` (25 mentions), the rest of `AWS_MIGRATION_MANUAL_STEPS.md`, `UDAY_REBRAND_CUTOVER.md`, and comments in `front/lib/api/config.ts:592`, `permissions/shadow.ts`, `sandbox/db.ts:1107`, `sandbox/image/litestream/litestream.yml:8`, `resources/storage/index.ts:50`, `lib/swr/user.ts:43`, `start_worker.ts:48`, `temporal/agent_loop/config.ts:24`, `temporal/workos_events_queue/activities.ts:103`, `lib/poke/search.ts:149`, and three Slack formatter comments. The `litestream.yml` one ships inside the sandbox image, so fixing it is a template rebuild for a comment.
8. **Product-content decision for the operator:** the Datadog MCP-server catalog entry (users may connect their own Datadog account), the "Trusted by Datadog" logo and the CEO testimonial on the marketing site, the sparkle Datadog logo. These are not wiring; whether to drop them is a product call.
9. **Other analytics are untouched:** PostHog and Google Tag Manager remain. Not part of "remove Datadog", flagged in case the intent was broader.
10. **8 poke admin deep-links** into `app.datadoghq.eu/logs` now point at an org that will be closed — #393's PR (the ticket's "zero references" criterion covers them).
11. **The `sandbox-image-ack` gate is unresolved.** PR #546 stays red on that one check until the reviewer adds the label (or asks for the tag bump and kill switch to be done).

## Verification

All commands run in `/home/dust/dust-dd392` unless stated. Every gate below is reported as it ran, including the failures and what caused them.

### Environment (it mattered)

The worktree had no install of its own. The main checkout's `node_modules` was symlinked first and was **wrong for this purpose**: its `front/node_modules` is a half-finished npm reify — 21 entries the lockfile does not declare (a nested `@anthropic-ai/sdk@0.131.0`, `@babel/*`, `@lingui/*`, npm `.name-hash` rename leftovers) and 11 declared entries missing. Typechecks against it reported errors that belong to nobody's change. Replaced with a symlink farm over `/home/dust/dust-deploy`'s complete install of the **identical lockfile** (`e0a44755…`), workspace packages redirected to this worktree's sources, with `sparkle` and `sdks/js` built here (`.scratch/aws-cost-400/dd392_farm.py`).

### Typecheck (`tsgo --noEmit`)

| Workspace | Result |
|---|---|
| front | **exit 0, 81 s, 0 errors** (re-run by the pre-commit hook on both commits: 104 s and 72 s) |
| front-spa | **exit 0, 61 s, 0 errors** |
| extension | **exit 0, 36 s, 0 errors** (re-run after the `global.d.ts` edit) |
| marketing | **exit 0, 0 errors** (re-run after the logger rewrite) |
| sparkle | **exit 0, 0 errors** (re-run after the reporter change) |

Failures on the way, all environmental:

- Against the broken checkout: front 11 errors, front-spa 11, extension 4 — all in four untouched `front/lib/model_constructors/sdk/anthropic_ai/*` files, caused by the nested SDK copy. Gone with the farm.
- Against the donor's *prebuilt* SDK: front and front-spa each 1 error in `types/assistant/models/sdk_drift.test.ts` — the donor's `dist/types.d.ts` was built 2026-11-30 from a source 21 model IDs older than the branch. Fixed by building `sdks/js` in this worktree.
- Four front runs were killed by my own guard (time/memory box) at 4.6 GB, 6.0 GB and — in an A/B — 5.5 GB on both legs. Cause: the front typecheck's natural peak is just over 6 GB on this box and my ceilings sat below it; one run was also genuinely slow because the box was swapping under another session's load. With an 8 GB ceiling it completes in 81 s. The stopped runs are **not** counted as passes.

### Lint and format

- `npx biome ci --error-on-warnings .` (whole repo, as CI's format-check runs it) → `Checked 9982 files in 365s. No fixes applied.`, **exit 0**.
- Pre-commit hooks, both commits: `check-main-branch`, `ggshield-scan`, `actionlint`, `core-fmt`, `biome`, `front-typecheck`, `package-lock-check` — all ✔ (first commit 164 s, second 73 s).

### Tests

- `npx vitest --config vitest.cors.config.mjs --run` → **2 files, 9 tests passed, 1.00 s** (`config/cors.test.ts` 4/4, `config/datadog_guard.test.ts` 5/5).
- **Tripwire red-first:** with `front/config/zz_tmp_wiring.ts` containing `import { datadogLogs } from "@datadog/browser-logs";` planted, the guard fails:
  `× sources carry no Datadog wiring` with
  `front/config/zz_tmp_wiring.ts:1 — a Datadog SDK package: import { datadogLogs } from "@datadog/browser-logs";` and
  `front/config/zz_tmp_wiring.ts:2 — the browser-logs client: export const tmpWiring = datadogLogs;`. File removed afterwards.
- Costs and sandbox policy, via a temporary database-free config: `lib/api/costs/allocation.test.ts` **42/42**, `lib/api/sandbox/image/network_policy.test.ts` **4/4**, plus six other cost files — **130 passed** overall. Three cost files I did not touch (`collector`, `collector_window`, `manual_entries`) failed to load with `FRONT_DATABASE_URI is required but not set`; they need the default config's live test database and are outside this change.

### Builds

- `npm run package:chrome:release` in `extension/` → `✔ UdayExt [release]: Compiled successfully in 2.01m`, exit 0, 0 "Webpack compilation errors", 0 fatal, no `DATADOG_CLIENT_TOKEN` in the log. **0 Datadog references across the 62 built files**; built `manifest.json` CSP carries no Datadog host. This is the mode that threw before the change.

### Static checks

- `yaml.safe_load` on the 6 edited workflow/action files: all parse. All 6 extension manifests and the 3 `package.json` files parse.
- Residual-reference sweep at `1885d0c8ba` (`git grep`, case-sensitive wiring tokens): no `@datadog/`, `datadogLogs`, `datadogLogger`, `DD_RUM`, `DD_LOGS`, `initDatadog*`, `datadoghq-browser-agent.com`, `browser-intake-datadoghq`, `http-intake.logs.datadoghq`, `api.datadoghq.eu`, `NEXT_PUBLIC_DATADOG_`, `VITE_DATADOG_`, `DATADOG_CLIENT_TOKEN` under `front`, `front-spa`, `extension`, `marketing`, `sparkle/src`, `.github/workflows`, `.github/actions`, `dockerfiles/*.Dockerfile`; lockfile has 0 `@datadog` packages. (A case-insensitive grep for the bare word still finds product content and the #544-owned infra lines — listed under Risks.)
- Facts behind the "never initialized" statement: `gh secret list` shows `DD_API_KEY` and no `DD_CLIENT_TOKEN`; `.github/configs/*/.env.*`, `.env` contain no `DATADOG` key (names only); the deleted SPA init returned early on an empty token.

### Not run

- The full front test shards (PR shards are `ci:full`-label-gated; left to the main-merge run).
- A production SPA build — deferred to the post-merge tarball, where it is the deliverable.
- Firefox and front extension builds locally (only Chrome release was built; all three typecheck).
- The marketing and sparkle builds locally (CI runs them on the PR).
- **CI on PR #546 (final):** 19 checks pass — six `tsgo` jobs, three builds, two test jobs, `format-check`, `actionlint`, `audit`, `resolver-harness`, `react-doctor`, `danger-front`, `danger-connectors`. One fails: **`Danger`**, the repo's `sandbox-image-ack` gate. It fires on any edit under `front/lib/api/sandbox/image/` and asks for a label confirming an image tag bump plus a post-deploy kill of old sandbox versions. Neither is needed here — the hunk is the egress allowlist only, the image is unchanged, and the policy reaches every sandbox created after the roll — so the label was **not** added by me (its text promises both steps). The reasoning is documented in a PR comment; the decision is the reviewer's. Front test shards were skipped on the PR (`ci:full` label gate).

## Review record (two-axis, on `20e0330688`)

Two independent reviewers — one on `CODING_RULES.md` plus a code-smell baseline, one on ticket #392 — reported separately.

**Standards — 11 findings.** Fixed: (1) `reportClientError` dropped the stack and used `console` without a stated reason (GEN8); (2) `ErrorBoundary`'s `console.error` likewise; (3) logger comment claimed the SDK "was never initialized" — not true of every build; (4) marketing logger copy claimed extension bundles resolve to it; (5) stale text in `build-aws.yml`, `cors.test.ts` and the migration manual; (6) `traceparent`/`tracestate` had no producer; (7) the marketing logger copy had clobbered `??` with `||`; (11) no tripwire. Deliberately not changed: (6b) the sourcemap build-then-delete step; (8) logger silent in production while error reporters write to the console — kept and made explicit; (9) `dd-privacy-mask` naming; (10) `process.env.NODE_ENV` read directly in a browser bundle (pre-existing; the bundler inlines it). `front/lib/swr/user.ts`'s stale comment goes to #393.

**Spec — nothing implemented wrongly.** Partial: "webpack alias gone" only in intent (alias retargeted, and must stay). Criterion 4 pending by design. Assessed as safe additions beyond the ticket text: Firefox permission/CSP/`global.d.ts`, CORS headers, sandbox hosts, cost topology, the core comment, the sparkle reporter. Two hand-off gaps recorded: the tarball check must grep for intake hosts (product content contains the vendor name), and a published extension needs a re-release. The reviewer's "mis-ordered" concern on the cost node rested on `main` describing production; it does not for Datadog until #544 merges.

**Caught while writing this report:** the PR description said 28 import sites were renamed; the diff shows 21 (19 in `front`, 2 in `marketing`). Corrected in PR #546.
