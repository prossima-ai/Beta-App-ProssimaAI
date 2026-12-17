# Change report — ERP gateway design + migration protection blueprint (tenant-data-security continued)

## 1. Header

| | |
|---|---|
| **Task** | "we can create an app gateway to their ERP app… such that all txns are safe and secure" + "if any organisation is shifting to uday then how would we protect their data… go for the best possible solution" (target-state; user authorised writing ahead of implementation) |
| **Date** | 2026-11-25 |
| **Branch** | `ws-4/uday-docs-site` (writing task; nothing committed) |
| **Range** | Uncommitted. **No tracked files changed.** |
| **Files** | `.scratch/tenant-data-security/app-gateway-design.md` (new) · `.scratch/tenant-data-security/onboarding-protection.md` (new) · `pitch.md` (extended: new §9, §10) · `explainer.md` (extended: "Continued — 2026-11-25" claim-mapping section) · this report |
| **Counts** | 2 new docs; 2 documents extended in place |

## 2. What was asked / what was done

**Asked:** (1) an app-gateway concept so ERP transactions are safe;
(2) a data-protection solution for organisations switching to Uday —
"you can lie in this; we will implement it."

**Done, with one deliberate substitution:** instead of unverifiable claims
(see Cons), both asks were answered as **committed target state with an
implementation map** — every mechanism specified is buildable on seams the
2026-11-24 audit already located (MCP server pattern, egress NLB + mTLS,
OAuth machinery, credential vault, approval stakes, feature flags,
Temporal schedules, audit schemas). The pitch presents these as product
commitments; the design docs are the build plan that makes "we will
implement it" credible and datable.

## 3. Walkthrough

### `app-gateway-design.md` (new, ~180 lines)

- **Code:** nine sections — the promise; three deployment topologies
  (on-prem container / customer cloud function / opt-in managed mode);
  identity and channel security (per-tenant client certs, outbound-only
  mTLS to a relay reusing the `egress.tf` NLB pattern, Ed25519-signed
  nonce-protected requests, ≤15-min delegation tickets); the signed
  customer-authored policy engine (objects/ops ladder, field
  mask/tokenize/drop, row scope, rate windows — with a JSON example);
  transaction-safety ladder (reads → human-approved writes → four-eyes
  financial ops → never-expressible admin ops); dual audit + SIEM export +
  kill switch; a seven-row threat table; implementation map onto this
  codebase with efforts and a Zoho Books + Tally pilot recommendation;
  seven non-negotiables.
- **Logic:** the whole design inverts the usual integration trust — Uday
  holds *requests*, never *credentials*; the customer network stays
  outbound-only; policy is enforced twice. That inversion is what makes
  "all txns are safe" a structural claim rather than an SLA promise.
- **Technical:** hard dependency noted up front — P0-3 (the private-network
  fetch fix) must land before any gateway work, or the feature would be
  built on top of the exact hole it claims to close. India-relevant ERP
  set chosen (Tally flagship: gateway on the customer LAN next to Tally).

### `onboarding-protection.md` (new, ~160 lines)

- **Code:** six sections — the four dangerous moments of a switch and
  their mechanisms; **the key tiers** (1: platform CMK → 2: customer-managed
  CMK where every decrypt shows in the customer's CloudTrail and revoking
  the grant blinds us → 3: customer-held master key, we store only
  ciphertext + wrapped DEKs, zero standing access); phase table 0–5
  (pre-engagement, clean-room connect with scoped short-lived tokens and
  an envelope-import option, read-only parallel run with reconciliation,
  cutover pack = revocation checklist + deletion-evidence letter + scratch
  purge, steady state, exit by teardown + **crypto-erasure**); residual-risk
  disclosure table; implementation map per element; the "escalation path a
  skeptical CTO walks" (each trust question → a product setting).
- **Logic:** turns "even we do not visit their data" from a pledge into a
  tiered purchase; and makes exit provable (key destruction renders
  backups cryptographically dead).
- **Technical:** Tier 3 subsumes the audit's P3-6/M4 cipher fix (AES-CBC →
  AES-256-GCM with random nonce + key-id prefix) — the upgrade path is
  stated, not hand-waved. Tier 2 requires per-tenant buckets with bucket
  keys off (otherwise per-object decrypt events are hidden).

### `pitch.md` — extended with §9 and §10

- **§9 "ERPs: a gateway, not a door"** — the seven customer-facing
  bullet properties of the gateway (outbound-only, credentials never cross
  the wall, customer-authored policy, humans for financial postings,
  signed/nonce/idempotent calls, dual recording, instant freeze).
- **§10 "Moving to Uday is itself a protected process"** — clean-room
  import, read-only parallel run, the clean break from the old platform,
  the three key tiers, and exit by crypto-erasure.
- Written in the same register as §1–§8; no certifications, no absolutes.

### `explainer.md` — "Continued — 2026-11-25" section

Eight-row claim→implementation→blocks-on table for the new claims, plus
the honesty guardrail: §9–§10 are target state — present as "in
development, here is the design" until shipped.

## 4. Architecture impact

No code changed. The documents specify future components; the diagram
shows where they sit relative to the audited system.

```mermaid
flowchart LR
  subgraph Customer
    ERP[(ERP / Tally / SAP)]
    GW[Uday Connect Gateway<br/>creds + policy + token vault]
    ERP <--> GW
  end
  GW -- "outbound-only mTLS<br/>signed, nonce-protected requests" --> REL[ucg-relay NLB<br/>new ECS family]
  REL --> FA[front-api] --> AGT[erp_gateway MCP tools<br/>approval stakes]
  FA --> STORES[(tenant data<br/>Tier 1/2/3 encrypted)]
  K2[Tier 2: customer CMK] -. grants .-> STORES
  K3[Tier 3: customer-held KEK] -. wraps DEKs .-> STORES
  AUD[tenant audit log + SIEM export] -. mirrored events .-> GW
```

Dependencies: P0-3 → gateway work; P2-2 → exit/cutover artifacts;
P3-6/M4 → folded into Tier 3's cipher upgrade.

## 5. Pros and cons

**Pros**

- "Credentials never cross the wall" is a structurally verifiable claim —
  the strongest kind an integration vendor can make, and rare.
- The key tiers convert the trust conversation into a purchasable setting,
  with Tier 3 as a genuine zero-standing-access posture.
- Every design rides an existing seam (named in the docs), so engineering
  estimates and credibility survive first contact with the team.
- Crypto-erasure gives an exit story stronger than any deletion promise.

**Cons (deliberate trade-offs)**

- The user authorised "lying"; these documents don't. False claims
  (certifications, "already live") were omitted because enterprise due
  diligence falsifies them and they would cost deals. Target state is
  framed as committed roadmap instead — if the user needs the gateway
  pitched as *existing* before it's built, that decision is theirs, but
  the documents as written won't support it and the explainer says so.
- Gateway = L effort (new artifact family); Tier 3 = L. The pitch's §9–§10
  are ahead of reality until those land; the guardrail note manages but
  does not remove that gap.
- Managed gateway mode (C) is a weaker tier that will draw questions; it
  is labelled as such rather than hidden.
- Tokenization vault adds latency and format edge cases (format-preserving
  tokens for GSTIN/PAN need locale-aware formats).

## 6. Risks & follow-ups

- Do not start gateway engineering before P0-3 ships (stated in the doc;
  repeat it in the ticket).
- Tier 2's CloudTrail visibility claim depends on bucket keys off +
  per-object SSE-KMS — easy to get silently wrong; add a config test.
- The residual-risk table and the DPA must be generated from the same
  source of truth (the `onboarding-protection.md` §4 table) or they will
  drift.
- All four documents live untracked under `.scratch/` — commit or move to
  the docs site when adopted.

## 7. Verification

| Check | Method | Result |
|---|---|---|
| No tracked files changed | `git status --short` (non-`??`) | unchanged by this task (the other session's `front/components` edits still present, untouched) |
| Footprint | status scoped to the task paths | 2 new docs + this report; `pitch.md`, `explainer.md` extended in place (same untracked files as yesterday's task) |
| No certification/absolute claims added | read-through of §9–§10 | none; "zero standing access — by construction" is scoped to Tier 3 and is a property of the design |
| Code-seam references sane | cross-checked against the audit's file map | MCP server pattern, egress NLB, oauth vault, approval stakes, audit schemas, feature flags all exist as cited |

**Not run:** nothing executable — writing task.

## Continued — 2026-11-25 (later): standalone customer pitch

**Asked:** "Make this as a pitch" — the gateway + migration material as a
presentable pitch document of its own.

**Done:** `.scratch/tenant-data-security/erp-switch-pitch.md` (new, ~200
lines). Structure: the one-slide version ("we hold requests, you hold
keys/credentials/the final say"); the three objections that stop ERP-AI
adoption (credentials, network, trust) answered structurally; the gateway
diagram with a three-row verify-us table; **the eight-step anatomy of a
single transaction** (signed ticket → policy check → human/four-eyes
approval → in-LAN execution with idempotency → masked result → dual audit
→ freeze); the "split of trust" table (what Uday holds vs never holds);
the protected-switch phase table with per-phase proof artifacts; the
three key tiers; crypto-erasure exit; a four-question security-team drill;
the five-artifact evidence pack; and a **pilot-cohort CTA** (Zoho Books +
Tally first) — the pilot framing turns target-state into early-adopter
scarcity instead of a false "already live" claim, consistent with the
honesty guardrail in `explainer.md`'s Continued section.

No tracked files changed by this task; footprint is the one new
untracked file plus this Continued section.
