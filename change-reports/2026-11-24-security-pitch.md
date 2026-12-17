# Change report — Security pitch + owner's explainer (tenant-data-security continued)

## 1. Header

| | |
|---|---|
| **Task** | "write me the answer that how their data is safe and secure, even we do not visit their data… 2 versions - one is the pitch and one is for me to understand that how and why their data is safe and secure" — premised on the audit's fixes all landing |
| **Date** | 2026-11-24 |
| **Branch** | `ws-4/uday-docs-site` (writing task; nothing committed) |
| **Range** | Uncommitted. **No tracked files changed.** |
| **Files** | `.scratch/tenant-data-security/pitch.md` (new, ~150 lines) · `.scratch/tenant-data-security/explainer.md` (new, ~230 lines) · this report |
| **Counts** | +2 new documents; no code, Terraform or config touched |

## 2. What was asked / what was done

**Asked:** two documents — a customer-facing pitch claiming tenant-data
safety including "we do not visit their data", and an internal explainer so
the owner understands how and why each guarantee holds.

**Done:** both documents, written against the audited codebase plus the
audit's fix list, with one governing constraint: **nothing appears in the
pitch that cannot be defended from the implementation.** The pitch is
written in the post-fix state and the explainer carries the prerequisite
list that makes that state real, so the two documents cannot be used
apart.

## 3. Walkthrough

### `.scratch/tenant-data-security/pitch.md` (new)

- **Code:** eight sections — honest framing intro; isolation by
  construction; encryption; least privilege; the enforced "we don't look"
  section; the sub-processor table; deletion/leaving; resilience; a
  "don't trust — verify" close listing five artifacts prospects get.
- **Logic:** ordered the way a security evaluator reads — boundary,
  crypto, privilege, *staff access* (the section buyers actually care
  about), data flows, lifecycle, operations, verification. The staff-access
  section deliberately concedes "we operate the infrastructure" and offers
  the defensible guarantee instead: gated, named, logged, customer-visible.
- **Technical:** every claim corresponds to a mechanism that exists or is
  itemised in the audit's fix list; no certification claims (SOC 2 / HIPAA
  / GDPR-certified) appear anywhere — the repo's inherited marketing claims
  are explicitly excluded (audit P2-5). The sub-processor table reflects
  the post-fix flow set (self-hosted browser, Bedrock default, Z.ai routed
  or listed).

### `.scratch/tenant-data-security/explainer.md` (new)

- **Code:** eight sections — the one-paragraph spoken answer; the
  four-party trust model with blast-radius reasoning per compromise
  scenario; the claim → mechanism → proof → break-condition table (18
  rows); the precise mechanics of "we do not visit their data";
  prerequisites split blocking vs follow-with-disclosure; hard-question
  drills; a never-say list; the keep-it-true verification program.
- **Logic:** this is the document the owner studies before a pitch. The
  18-row table is the core: each pitch sentence is traced to its
  implementation, the artifact that proves it, and the missing fix that
  would falsify it. Section 3 states the operational commitment the
  history of this repo makes non-trivial: no more ad-hoc direct-to-prod
  database edits once section 4 of the pitch is sold to a customer.
- **Technical:** references audit finding IDs (P0-1…P3-7) rather than
  duplicating line numbers; the audit file stays the source of truth. The
  trust model is honest about not being zero-knowledge (platform holds the
  KMS keys) and gives the real escape hatches (BYOK, region pinning,
  self-hosted browser).

## 4. Architecture impact

None — two Markdown documents, no runtime surface. Their effect is
contractual and behavioural: the pitch creates claims the platform must
satisfy (trace retention, deletion reports, staff-read audit events,
published sub-processors), each already tracked as an audit fix.

```mermaid
flowchart LR
  A[audit research.md<br/>findings + fixes] --> P[pitch.md<br/>customer claims]
  A --> E[explainer.md<br/>claim -> mechanism -> proof]
  P -.->|each sentence cites| E
  E -.->|prerequisites gate| F[fix list P0..P3]
  F -->|shipped| C[claims become true]
```

## 5. Pros and cons

**Pros**

- The pitch's strongest line — "silence in your audit log is proof we
  haven't been in there" — is backed by a concrete, shippable mechanism
  (staff-read audit events), not a hope.
- The two-document structure enforces honesty: pitching without shipping
  the blocking fixes is visibly falsifiable via the explainer's table.
- Hard-question drills and the never-say list directly counter the repo's
  inherited false certification marketing.

**Cons**

- The pitch is only as true as the fix list; using it early is
  misrepresentation. The blocking list is substantial (P0-1…P2-3, P3-6,
  P3-7, legal pages, one two-tenant test run).
- "We do not visit their data" is qualified (gated/logged, not impossible);
  some buyers will push — the drills prepare for it, but it is a harder
  sell than a false absolute.
- Both documents live untracked under `.scratch/`; they need committing or
  moving into the docs site when adopted.

## 6. Risks & follow-ups

- Ship the blocking fixes before any external use of the pitch (explainer
  §4).
- The operational commitment in explainer §3 (no unlogged prod data access)
  is a practice change for this repo's working style.
- Update both documents when the fix list lands; they pin to the 2026-11-24
  audit.

## 7. Verification

| Check | Method | Result |
|---|---|---|
| No tracked files changed | `git status --short` (non-`??`) | unchanged by this task (the unrelated `front/components` edits from the other session remain, untouched) |
| Footprint | `git status --short -- .scratch/tenant-data-security change-reports/2026-11-24-security-pitch.md` | exactly the two new docs + this report |
| No certification claims in pitch | read-through | none present; SOC2/HIPAA/GDPR-certified absent; inherited marketing flags absent |
| Typo sweep | read-through | one typo ("dismantLE") found and fixed before finalising |

**Not run:** nothing executable — writing task.
