# Change report — WhatsApp integration research (pre-grilling)

## 1. Header

| | |
|---|---|
| **Task** | "Research all the WhatsApp documentation relevant to building this feature… before the grilling session" — WhatsApp tool: Phase 1 one-way (Uday → WhatsApp reminders / document-collection nudges to teammates), Phase 2 two-way (chat with Uday agents on WhatsApp + task-tag/task-reminder notifications). |
| **Date** | 2026-11-12 |
| **Branch** | `ws-4/sbx-sts-chaining-fix` (research task; nothing committed) |
| **Range** | Uncommitted. **No tracked files changed.** Two new untracked files under `.scratch/whatsapp/`. |
| **Files** | `.scratch/whatsapp/research.md` (+388 lines, 50,522 B) · `.scratch/whatsapp/repo-context.md` (+217 lines, 14,376 B) |
| **Counts** | +605 / −0 |

## 2. What was asked / what was done

**Asked:** Before the grilling session for the WhatsApp feature, run the
matt-pocock `research` skill against WhatsApp's official documentation so the
grilling is "focused and accurate."

**Done:** Two parallel research legs, both persisted to `.scratch/whatsapp/`:

1. **`research.md`** — background agent investigating **primary sources only**
   (developers.facebook.com, whatsappbusiness.com, faq.whatsapp.com, Meta
   Business Help Center; BSP vendor pages primary for vendor prices in §11).
   All 12 planned topics covered, 54 citations, every claim source-linked,
   ambiguities flagged in an explicit "unverified/caveats" list. Closes with
   §12: the ten open questions the research itself surfaces — the grilling
   agenda.
2. **`repo-context.md`** — Explore agent (foreground) mapping the **existing
   Uday/Dust seams** the integration would ride: the Novu notifications
   pipeline, the pod Tasks feature (and its missing event source), the Slack
   two-way bot architecture (the Phase 2 blueprint), the gmail internal-MCP
   server + OAuth provider pattern (the Phase 1 mold), webhook ingress, and a
   check that zero WhatsApp code exists today.

## 3. Walkthrough

No tracked file changed; each new file is one added-file hunk.

### `.scratch/whatsapp/research.md` — WhatsApp Business Platform docs (the deliverable)

**Code (what's in it):** 12 sections + sources + caveats. §1 product landscape
(Cloud API is the only first-party rail — On-Premises API died 2025-10-23; BSPs
are wrappers). §2 accounts/onboarding (number constraints, voice-OTP for
landlines/VoIP, 2-number cap until business verification → 20, Embedded Signup
**v4** — v2/v3 deprecated 2026-10-15 — as the multi-tenant path, Tech Provider
status + App Review required, onboarding cap 10→200/week). §3 auth (phone-number-
id vs WABA-id addressing, permanent system-user tokens, the two WhatsApp
scopes). §4 outbound core: **business-initiated messages require approved
templates**; free-form only inside the 24h customer-service window that each
inbound resets; template categories with **utility** the documented fit for
reminders AND document-collection nudges; Meta AI auto-recategorization
(since 2025-04, flips can be instant and silent, utility→marketing = ~7.5×
price in India); template mechanics (1,024-char body, ≤24h review, 250→6,000
cap, Hindi = `hi`, same-name-per-language translations); opt-in policy floor;
send-API payload shapes. §5 pricing: **per-message since 2025-07-01**, and the
**2026-10-01 shock — service messages (in-window replies) are no longer free**
(1,000 free/number/month, then charged); India rates utility ₹0.1150 /
marketing ₹0.8631 (secondary corroboration — official CSV is JS-gated);
INR billing mandatory by 2026-12-31. §6 webhooks (GET `hub.challenge`
handshake, `X-Hub-Signature-256` HMAC with app secret, 7-day retries ⇒
idempotency required, 3 MB payloads). §7 two-way mechanics (window semantics,
mark-read + 25s typing indicator in one call, voice notes = OGG/Opus with
5-minute-expiry download URLs ⇒ fetch immediately, **no native identity —
`wa_id` is just the phone, Uday must map phones→users itself**, 80 msg/s/number
but 1 msg/6s/recipient). §8 groups: **the historical "no groups" answer is
outdated** — a Groups API now exists (OBA required, invite-only, **max 8
participants**, no interactive messages); still **no broadcast-list API** ⇒
"notify N teammates" = N 1:1 template sends, each billed. §9 error-code table
(131047 window-expired, 131026 not-on-WhatsApp, 130429/131056 rate, 132000
param mismatch…). §10 India notes (DLT doesn't apply — flagged as consensus-not-
primary; E.164 with `+` for API, without for wa.me; account timezone →
Asia/Kolkata). §11 BSP comparison (Twilio $0.005/msg ≈ 4× Meta utility rate;
360dialog €49/number/mo; Gupshup $0.001/msg; Wati/AiSensy inbox SaaS —
**direct Cloud API is the right default; Gupshup the fallback**). §12 the ten
grilling questions. Sources list: ~40 primary URLs + flagged secondary.

**Logic (why it exists):** the grilling session's accuracy budget. The feature
request embeds at least eight decisions (channel ownership, opt-in, templates,
identity, routing, cost, groups, notifications) that the docs answer
constrainingly — several in ways that changed in the last 18 months
(per-message pricing 2025-07; service-message charging 2026-10; Groups API
emerging; Embedded Signup v2/v3 sunset 2026-10). §12 exists to convert
research findings into the grilling agenda rather than leaving them as prose.

**Technical:** every number a spec would rely on is source-dated; the four
items that could NOT be verified against primary sources (India marketing
rate, dev-mode 5-recipient cap, FEP 7-days-vs-72h, DLT non-applicability) are
isolated in the caveats list so they can't silently poison a spec; §5.4 gives
the cost envelope (20-teammate reminder ≈ ₹2.30) the grilling will need for
pricing decisions.

### `.scratch/whatsapp/repo-context.md` — existing seams (the other half of the grilling input)

**Code (what's in it):** five mapped areas with file:line refs. (1) **Novu
notifications**: workflows in `front/lib/notifications/workflows/`, the
`conversation-unread` workflow's `step.chat` Slack push (L379) as the WhatsApp-
push precedent, `/api/novu` callback mounting, `ensureSlackNotificationsReady`
bootstrap pattern, `notifications_queue` temporal worker. (2) **Pod Tasks
feature exists** (`project_task` models/resources/routes, `pod_tasks` internal
MCP server with a purpose-built `dueWithinHours` filter, hourly
`projectTodoWorkflow`) — **but has NO notification event source, no @mentions
(assignment via `userId` only), and no phone-number field on users**. (3)
**Slack two-way bot flow end-to-end** (webhook ingress
`connectors/src/api_server.ts:183` → `SlackConfigurationResource` team→workspace
mapping → `SlackChatBotMessageModel` thread→conversation cache → DustAPI agent
invocation → stream-back). (4) **gmail internal MCP server + OAuth provider
pattern** (metadata/registry/provider/connection/token-resolution/tool-handler
chain; the `slack_tools`-vs-`slack_bot` provider split as the Phase1/Phase2
precedent). (5) **webhook ingress surfaces** + the multi-tenant webhook-router
precedent. Ends with a seam-by-seam synthesis: Phase 1 = gmail-shaped internal
MCP server + WhatsApp provider + pod_tasks data; Phase 2 = Slack-shaped channel
clone with `wa_id` keys.

**Logic:** the grilling must decide not just *what Meta allows* but *what the
repo makes cheap* — this file is the counterweight to research.md so decisions
land on real seams (e.g. "task notifications need a new event source" is a
scope decision the grilling must make explicitly, not discover mid-build).

**Technical:** all claims carry file:line anchors so the spec/ticket phases can
verify without re-exploration; the two WhatsApp references already in the repo
(HubSpot tool prose, GTM brief) are recorded to prove greenfield status.

## 4. Architecture impact

**None on shipped code** — no tracked file touched; both artifacts are
untracked scratch notes in the established `.scratch/<topic>/` convention.

Research-time architecture conclusion (what the two files jointly establish,
for the upcoming spec):

```mermaid
flowchart LR
  subgraph existing[Uday seams — exist today]
    NOVU[Novu workflows<br/>conversation-unread: step.chat Slack] 
    TASKS[pod_tasks MCP server<br/>list_tasks dueWithinHours]
    GMAILPAT[gmail internal-MCP pattern<br/>+ OAuth provider registry]
    SLACKBOT[Slack bot: webhook → config map<br/>→ thread→conversation cache → DustAPI]
    CONN[connectors Express<br/>/webhooks/:secret/*]
  end
  subgraph meta[Meta side — researched]
    WA[WhatsApp Cloud API<br/>POST /phone_number_id/messages]
    WH[Webhooks: X-Hub-Signature-256<br/>wa_id = phone]
    TPL[Utility templates<br/>₹0.115 India]
  end
  GMAILPAT -. Phase 1: whatsapp tool server .-> WA
  TASKS -. reminder data source .-> GMAILPAT
  WH -. Phase 2: whatsapp_bot webhook .-> CONN
  CONN --> SLACKBOT
  SLACKBOT -. cloned shape .-> WA
  TASKS == no event source today ==>|new| NOVU
  NOVU -. WhatsApp push step .-> WA
```

Dashed edges are researched-and-proposed (not built); solid edges exist in
code today.

## 5. Pros and cons

**Pros**
- Both artifacts persist into the repo (`.scratch/whatsapp/`), so the grilling,
  spec, and ticket phases cite rather than re-research — the exact failure the
  research skill exists to prevent.
- research.md is primary-sourced with 54 citations and per-claim dating; the
  four unverifiable items are quarantined in an explicit caveats list instead
  of laundered into fact.
- The Oct-2026 service-message pricing change was caught — every pre-Oct-2026
  cost model (including most blog guidance) is stale; this protects the spec's
  Phase 2 economics.
- The Groups API status change was caught (the widely-repeated "no groups"
  answer is outdated) AND correctly bounded (OBA + 8-participant cap ⇒ not a
  v1 mechanism).
- repo-context.md converts "tasks + notifications" from assumptions into
  pinned facts: tasks exist, task events don't, phone-number binding doesn't
  exist — three scope items the grilling must now decide explicitly.

**Cons**
- India rate figures rest on secondary corroboration (Meta's rate-card CSV is
  behind a JS-gated rotating URL); the file flags this but the numbers feeding
  any cost model remain unverified against WhatsApp Manager until an operator
  checks.
- The dev-mode 5-recipient cap could not be confirmed on a current official
  page (community + dashboard UI only) — noted in caveats.
- research.md §11 (BSP pricing) mixes vendor-official pages with "as fetched
  2026-11" snapshots — vendor prices drift; fine for a direction call, not for
  contract-level numbers.
- Repo-context line numbers will rot with the next refactors (inherent to
  file:line anchoring; acceptable for near-term consumption).

## 6. Risks & follow-ups

- **Confirm in WhatsApp Manager before cost modeling** (research.md §5.2):
  utility ₹0.1150 and the current India marketing rate.
- **Pricing timeline risk:** FEP window "up to 7 days" (current pricing page)
  vs "72 hours" (deprecated pages) appears mid-transition — re-verify at
  implementation time.
- **Two product-level facts that grew scope:** (a) task notifications have no
  event source today (new trigger work, or a scan in the hourly
  `projectTodoWorkflow`); (b) users have no phone-number field — collection +
  verification is new surface. Both are grilling decisions, recorded so they
  can't be discovered late.
- **Meta bureaucracy on the critical path** if direct Cloud API is chosen:
  business verification + App Review gate Advanced Access, the 2,000 messaging
  tier, 20 numbers, and Embedded Signup — schedule lead time or fall back to
  Gupshup (§11).
- Next step per the user's plan: the grilling session (§12 of research.md is
  its agenda), then to-spec/to-tickets.

## 7. Verification

- `ls -la .scratch/whatsapp/` → both files present (research.md 50,522 B;
  repo-context.md 14,376 B).
- `wc -l` → research.md 388 lines, repo-context.md 217 lines, total 605
  (matches the +605/−0 header).
- `grep -c 'http' research.md` → 54 URL citations.
- `grep -n '^#' research.md` → all 12 sections + Sources + caveats present and
  ordered as planned.
- Both files read in full by this session (review pass): structure matches the
  agent reports; no empty or placeholder sections.
- `git status --short -- .scratch/whatsapp/` → `?? .scratch/whatsapp/` only;
  no tracked file modified anywhere in the task.
- Not run (not applicable): tests, typecheck, lint — no code changed.
