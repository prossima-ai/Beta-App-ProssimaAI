# Change report — 2026-11-14 — Dashboard UI prototype (3 variants)

## 1. Header

| | |
|---|---|
| **Task** | "before using skill $archify show me how would this dashboard look like, give me a visual" — a look-first mockup of the Uday Cost & Architecture dashboard proposed earlier this session (AWS architecture map + all paid-platform billing + per-workspace attribution) |
| **Date** | 2026-11-14 |
| **Branch** | `ws-4/uday-docs-site` (prototype is untracked scratch — no repo code touched) |
| **Range** | Uncommitted; both files new (untracked) |
| **Files** | `.scratch/dashboard-proto/index.html` (new, 717 lines), `.scratch/dashboard-proto/check.cjs` (new, 74 lines) |
| **Counts** | +791 / −0 (one transient `.check.js` created and deleted mid-task, +0 net) |

## 2. What was asked / what was done

**Asked:** Before speccing the dashboard (the earlier `to-spec` → `to-tickets` plan, with archify diagrams inside the spec), see what the dashboard would actually look like — a visual.

**Done:** Followed the `prototype` skill's UI branch (archify itself declares "Not for dashboards", so it was correctly *not* used for this artifact). Built a single standalone, dependency-free HTML file with **three structurally different dashboard variants** — A: classic ops console (sidebar + KPI strip + panels), B: money-first editorial single-scroll, C: map-first (the architecture graph *is* the dashboard, clickable, with Cost/Health overlay + node inspector) — switchable via a floating bottom bar, `←`/`→` keys, and a shareable `#variant=A|B|C` URL hash. All data is SAMPLE data seeded from the Oct–Nov cost-program findings (post-wave-3 run-rate ≈ $502 prod MTD + $158 member, $1,200 budget, LLM $18.40 via LiteLLM, the Browserless 98%-units-exhausted alert class, 3-workspace attribution, E6-restricted E2B, pre-launch Razorpay). Derived numbers are computed from the sample arrays, never hard-coded, so every view agrees. A headless Node harness executes the real render functions across 10 view states and asserts output well-formedness and number coherence.

## 3. Walkthrough

### `.scratch/dashboard-proto/index.html` (new file, 717 lines)

**Hunk 1 — top-of-file plan comment + `<head>`/CSS design system (lines 1–60ish, 62–190)**

```html
<!--
  PROTOTYPE — THROWAWAY. Not production code. Do not wire to real APIs.
  Question: "What should the Uday Cost & Architecture dashboard look like?"
  ... Assumption (prototype/UI skill, sub-shape B): standalone single HTML file
  instead of a route inside front/ ...
-->
```

**Code:** A comment block states the prototype question, the switcher contract, and the sub-shape assumption; then CSS custom properties (`--bg`, `--panel`, `--accent`, `--ok/--warn/--danger`, `--r`) plus shared component classes (`.panel`, `.chip`, `.kpi`, `.qbar`, `.alert`, `.spark`) and per-variant layout blocks (`.va-*` sidebar grid, `.vb-*` editorial, `.vc-*` full-bleed map) and the `.arch` SVG node/edge/zone classes.
**Logic:** The prototype skill requires the assumption stated at the top and a throwaway marker a casual reader can't miss; one design system across variants keeps the *structural* differences (the thing being judged) isolated from styling noise.
**Technical:** Zero dependencies by design — no CDN, no build — so it opens via `\\wsl$` path or `wslview` on this WSL2 box with no network. The `.arch.ov-health` CSS overlay rule pair is what makes variant C's Cost/Health toggle a one-class switch.

**Hunk 2 — sample data module (lines ~200–270)**

```js
const prodTrend   = [58,56,...,44, 36,38,35,37,34,36,38,35,36,34,37,35,36,35];
const memberTrend = [12,12,...,12, 11,11,12,11,11,11,12,11,11,11,11,12,11,12];
const PROD_MTD  = sum(prodTrend.slice(-14));   // 502
const MEM_MTD   = sum(memberTrend.slice(-14)); // 158
const MTD       = PROD_MTD + MEM_MTD;          // 660
const FORECAST  = {prod: Math.round(PROD_MTD/14*30), org: Math.round(MTD/14*30)};
```

plus `LLM` (4 model segments summing to $18.40), `AWS_SERVICES` (8 buckets summing to exactly `PROD_MTD`), `PLATFORMS` (10 rows: AWS prod/member, Hostinger, LiteLLM, Browserless/Firecrawl/WorkOS/E2B with quota objects, GCP, Novu), `WORKSPACES` (3 rows whose `llm` sums to `LLM_MTD`).

**Code:** Plain arrays/objects consumed by the render functions; all headline figures derive from them by `sum()`/arithmetic.
**Logic:** The invariant of the whole file: **derived numbers are computed, never restated**, so no two views can disagree (the check harness pins this — see §7). Trend arrays encode the real cost story: a step-down after wave 3 (≈$58 → ≈$36/day prod).
**Technical:** Sample data is explicitly labeled `SAMPLE DATA` in every variant's header chips; seeded from `.scratch/aws-cost` findings so the mockup argues with plausible magnitudes, not round numbers. The last-14-slice convention = "Nov 1–14 MTD" and is the only date assumption.

**Hunk 3 — chart helpers (lines ~272–360)**

`spark(vals,w,h)` (mini polyline), `areaChart()` (780×236 SVG: gradient fill, $ gridlines, dashed forecast segment from the last actual point to Nov 30, "today" marker), `donut(segs)` (stroke-dasharray segments with center total), `ring(pct,color,size)` (quota gauge with centered %), `qcell(p)`/`qcolor(pct)` (quota bar + 75%/90% threshold coloring).

**Code:** Hand-rolled string-building SVG generators, no chart library.
**Logic:** `qcolor` encodes the alert thresholds agreed in the dashboard design (amber 75%, red 90%) — the Browserless card renders red at 98%, demonstrating the quota-alert feature the spec will carry.
**Technical:** `stroke-dasharray`/`stroke-dashoffset` arithmetic on a single radius per ring; `areaChart` reserves 16 x-slots for the forecast so actuals and projection share one honest scale.

**Hunk 4 — architecture graph data + `archSVG(interactive)` (lines ~362–470)**

```js
const ARCH_NODES = [ /* 23 nodes: edge (users, hostinger, alb), external SaaS
  (e2b, browserless, firecrawl, workos, razorpay, novu), VPC/ECS (front-api,
  front-workers, connectors, web-session, temporal, litellm, core·oauth·tika),
  data & shared (rds-app, rds-vis, redis, s3, ecr, kms, bedrock) */ ];
const ARCH_ZONES = [ /* 4 dashed boundary rects */ ];
const ARCH_EDGES = [ /* 20 triples [from, to, label?] */ ];
function archSVG(interactive){ /* zones → edges (shortened for arrowheads) → nodes */ }
```

**Code:** Nodes carry `x/y` (hand-placed, viewBox 1240×674), `label/sub`, a cost badge, a cost-tier class `c0..c3`, and optional `hwarn` for the health overlay; zones render as dashed labeled rects; edges draw center-to-center with the endpoint pulled back 32px so the arrowhead stays visible.
**Logic:** One graph feeds three surfaces — variant A's Architecture tab, variant B's scaled minimap (`.minimap .scale{transform:scale(.52)}`), and variant C's interactive map — so the map looks identical everywhere and only interactivity differs. Badge content mirrors what the real collector would attach: MTD cost on AWS nodes, quota on external SaaS nodes ("5,882/6,000 units", "8/25 MAU", "restricted · E6", "pre-launch").
**Technical:** Cost overlay = per-node `c0..c3` stroke classes; health overlay = a single `.ov-health` root class whose `!important` strokes override cost tiers, with `hwarn` nodes (browserless) going amber. `interactive=false` sets `pointer-events:none` so the minimap never eats clicks. Node count/naming deliberately matches the real estate (front-api :25 / front-workers :24 / connectors :12 revisions, litestream→S3, temporal SQL visibility) so the mockup doubles as a requirements sketch for the discovery walk.

**Hunk 5 — `INSPECT` payloads (lines ~472–505)**

Per-node inspector dictionaries for variant C: title, subtitle, key-value rows (task-def revision, MTD cost, health, deploy digest…), optional 14-point sparkline, optional quota ring, and an editorial `note` where the design earns its keep (e.g. browserless: "Exactly the alert class the quota table exists to catch before an operator notices"; razorpay: "this becomes the revenue side of the per-workspace margin view").

**Code:** Lookup keyed by node id; nodes without an entry simply don't open an inspector.
**Logic:** The inspector demonstrates the drill-down contract — click a node → its cost/quota/health/links — which is the phase-3 interaction the spec must pin.
**Technical:** Data is illustrative but grounded (digest b409c6cb, wave-3 single-AZ decision, #249 ECR pin-prune risk, #339 wizard pending); links are inert `chip`s, honoring the prototype rule "read-only, no real mutations".

**Hunk 6 — `renderA()` ops console (lines ~507–600)**

Sidebar (logo, 4 nav buttons: Overview/Platforms/Architecture/Workspaces, collector-status footer) + topbar (crumb, date-range and account chips, SAMPLE chip) + per-tab body: Overview = 5-KPI strip (Gross MTD, **Net of credits $0 with the "credits mask 100%" warning**, forecast, budget ring, external SaaS), spend `areaChart()` + platform ledger, AWS-services bars, LLM donut, alert list; Platforms = full 10-row table with quota cells + status chips + sparks; Architecture = non-interactive `archSVG(false)`; Workspaces = attribution table + allocation/margin callouts.

**Code:** `A_TAB` state variable; `platformRows(compact)` renders ledger rows (compact) or table rows (full) from the same `PLATFORMS` array.
**Logic:** Variant A's argument is *density and familiarity* — everything one glance, sidebar scale-out path for future tabs (Budgets, Anomalies). The "Net of credits" KPI deliberately shows **$0 as a warning**, encoding the Sep-20 audit lesson (credits masked 100% of spend; gross is the honest run-rate) into the design itself.
**Technical:** KPI strip is a 5-column grid (≥1280px viewport assumed; degrades gracefully by wrap); ledger rows embed 84×22 sparks inside the right column.

**Hunk 7 — `renderB()` money-first editorial (lines ~602–648)**

Hero headline "Uday costs **$660** this month" + 5 hero stats; platform rail of ring-gauge cards (quota) / amount cards (spend); a single flex "where the money goes" stacked bar (9 categories, labels only on segments ≥ $30 with a full legend below); workspaces table; the architecture graph as a scaled-down minimap band ("full map → variant C"); a Cost vs Revenue pair where the revenue card reads **₹0 — Razorpay pre-launch, wizard #339 pending**.

**Code:** One `max-width:1080px` column; rail uses `auto-fit minmax(186px,1fr)`.
**Logic:** Variant B's argument is *the money story first* — a boss/investor page: one number, then the platforms, then who drives it, then the machine, then margin. The ₹0 revenue card makes the pre-launch state a feature of the design rather than an omission.
**Technical:** The stacked bar is `flex-grow` proportional to dollars — no chart lib; minimap reuses `archSVG(false)` at `scale(.52)` so it costs ~zero extra code.

**Hunk 8 — `renderC()` map-first + router/switcher (lines ~650–717)**

Full-bleed map (radial-gradient backdrop), HUD chips (title, Cost/Health overlay toggle, budget chip, SAMPLE chip), slide-in inspector panel on node click, collapsible bottom-right ledger drawer. Then the shared router: `VARIANTS` registry, `getVariantFromURL()` (honors `?variant=` on load, `#variant=` always), `setVariant()` (`history.replaceState` with a `location.hash` fallback — `replaceState` with a URL can throw on `file://` opaque origins), `render()` (mounts the active variant, wires per-variant listeners: A tabs, C nodes/overlay/drawer/inspector-close), floating switcher buttons + arrow-key cycling (guarded against input/contenteditable focus).

**Code:** Full re-render on every interaction (`innerHTML` replace + listener rebind) — deliberately brute force.
**Logic:** Per the prototype skill, the switcher must be visually distinct, keyboard-driven, reload-stable, and obviously not part of the design being judged; the hash fallback keeps deep links working when the file is opened directly from Windows (`\\wsl$`) or any browser that blocks `replaceState` on `file://`.
**Technical:** O(n) re-render is fine at this scale (≤17KB HTML per view); the one shared event surface (`#proto-switch`) survives re-renders because it lives outside `#app`.

### `.scratch/dashboard-proto/check.cjs` (new file, 74 lines)

**Hunk — the headless verification harness**

```js
const routerAt = script.indexOf('router + switcher');
const core = script.slice(0, script.lastIndexOf('/*', routerAt));
const mod = new Function(core + '; return {renderA, renderB, renderC, ...facts};')();
```

**Code:** Extracts the `<script>` body from the HTML, cuts it before the router banner (backing up to the comment opener so no dangling `/*` remains — the first harness version split mid-banner and died with `SyntaxError`), evaluates the pure render core inside `new Function`, and exercises it.
**Logic:** With no browser on this box (verified: no chrome/chromium binaries, no puppeteer cache), this is the strongest available check: it runs the *actual production render path* for 10 view states (A×4 tabs, B, C×cost/health/inspect-api/inspect-browserless/drawer) rather than a mock.
**Technical:** Asserts three classes of invariant: numeric coherence (PROD_MTD=502, MEM_MTD=158, MTD=660, forecasts, budget 55%, LLM 18.40, AWS-services sum === PROD_MTD, workspace-LLM sum === LLM_MTD), output well-formedness (no `undefined`/`NaN` leaks, `<div>` and `<svg>` open/close balance, minimum size), and spot content (browserless quota string in the inspector, `$660` hero in A/overview). Exit 1 on any failure — CI-able later if this grows.

## 4. Architecture impact

None on the platform: both files are untracked scratch; `front/`, `infra/`, and every tracked tree are untouched. The prototype's *internal* structure and its mapping onto the future real build:

```mermaid
flowchart LR
  subgraph proto["Prototype (throwaway, .scratch/dashboard-proto/)"]
    DATA["SAMPLE data module<br/>trend · LLM · platforms · workspaces"]
    HELP["chart helpers<br/>spark · area · donut · ring · qcell"]
    ARCH["archSVG graph<br/>23 nodes · 20 edges · 4 zones"]
    A["Variant A · ops console"]
    B["Variant B · money-first"]
    C["Variant C · map-first + inspector"]
    SW["floating switcher<br/>hash URL · arrow keys"]
    DATA --> A & B & C
    HELP --> A & B & C
    ARCH --> A & B & C
    SW --> A & B & C
  end
  CHK["check.cjs<br/>headless render + coherence"]
  CHK -.executes.-> DATA & A & B & C
```

When a variant wins, the fold-in targets (from the design agreed earlier this session): SPA admin route (`/admin/costs`, session-gated) renders the winning structure; `cost_daily`/`resource_graph`/`platform_quota` tables in RDS replace the SAMPLE module; the EventBridge→run-task collector replaces the arrays; react-flow (or this same SVG approach, scaled) replaces `archSVG`. No schema, API, env, or deploy-order consequences exist yet by construction.

## 5. Pros and cons

**Pros**
- Three genuinely *structural* disagreements (admin grid vs editorial scroll vs graph-first), per the prototype skill — not three recolors; the user can cherry-pick ("header of B, inspector of C") which is the real design output.
- Zero-dependency single file (hunks 1–2): opens from WSL, Windows, or an email attachment; nothing to install, nothing to break.
- Computed-not-stated numbers (hunk 2): every view provably agrees — the harness pins it — so feedback is about layout, never "why does B say $660 and A say $672".
- Grounded sample data (hunks 2, 5): budget-credit masking, Browserless exhaustion, E6-restricted E2B, pre-launch Razorpay — the mockup pre-bakes the deployment's real gotchas as visible design features.
- One graph, three surfaces (hunk 4): the architecture map stays consistent across variants at ~zero marginal cost.

**Cons**
- Hand-rolled SVG charts (hunk 3) cap out fast: no tooltips, no zoom/pan on variant C's map, no accessibility — fine for a 3-day mockup, not the shipped artifact (react-flow/recharts fold-in planned).
- Full `innerHTML` re-render per interaction (hunk 8): inspector keystrokes rebuild the whole map; acceptable at 23 nodes, would jank at 200.
- Variant C is fixed 1240×674 viewBox hand-layout (hunk 4): the real collector's node set will need an auto-layout pass (elk/dagre) — the mockup dodges exactly the hardest rendering problem.
- Keyboard cycling re-renders on every arrow press (hunk 8): no debounce; holding `→` thrashes render — harmless here, would matter with real data fetches.
- `check.cjs` string-scrapes the HTML for the script body (hunk, check.cjs): brittle to a second `<script>` tag or banner wording change — consciously accepted for a throwaway.

## 6. Risks & follow-ups

- **Not visually reviewed in a browser** — no chromium exists on this box (PATH + filesystem search both empty). Layout/typography are verified only as well-formed markup; color/overlap/spacing judgments await the operator opening the file. First action for the user: open it and flip A/B/C.
- Sample figures can be mistaken for live numbers — mitigated by SAMPLE chips in every variant header + file-top comment, but the numbers are plausible enough to fool a skimmer.
- The hash-fallback URL (`#variant=B`) works everywhere; the pretty `?variant=B` form only survives a page load where the browser permits `replaceState` on `file://` — share links should use the hash form.
- Follow-ups: (1) operator picks a winner or a hybrid; (2) run the `to-spec` flow with the chosen structure pinned (archify diagrams for the collector architecture belong there); (3) delete this folder or commit it to a throwaway branch per the prototype skill's capture rule — it must not leak into `front/`.

## 7. Verification

Commands run and their actual results:

```
node --check .scratch/dashboard-proto/.check.js   → JS_SYNTAX_OK (extracted script; temp file deleted)

node .scratch/dashboard-proto/check.cjs (first run)  → FAIL: SyntaxError Invalid or unexpected token
                                                      (harness split mid-banner → dangling /* — harness bug, fixed)

node .scratch/dashboard-proto/check.cjs (after fix)  → 22 PASS / 0 FAIL, exit 0:
  PASS PROD_MTD=502  MEM_MTD=158  MTD=660  forecast prod=1076  forecast org=1414
  PASS budget pct=55  LLM_MTD=18.4  AWS services sum=502  workspace LLM sum=18.4
  PASS render A/overview (13562 B, 112 divs, 6 svgs) · A/platforms · A/arch · A/workspaces
  PASS render B (17062 B) · C/cost · C/health · C/inspect-api · C/inspect-browserless · C/drawer
  PASS inspector quota present · A overview MTD present

Browser render check: NOT RUN — no chromium/chrome binary on this host
(path, /usr/bin, ~/.cache/puppeteer, filesystem find all empty)
```
