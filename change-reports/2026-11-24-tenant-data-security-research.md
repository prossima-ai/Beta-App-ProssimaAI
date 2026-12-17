# Change report — Tenant data security research (multi-tenant code audit)

## 1. Header

| | |
|---|---|
| **Task** | "Travel across my code and find out, if any company shifts on my Platform, then how would i make sure that their data is secured and safe.." |
| **Date** | 2026-11-24 |
| **Branch** | `ws-4/uday-docs-site` (research task; nothing committed) |
| **Range** | Uncommitted. **No tracked files were changed by this task.** |
| **Files** | `.scratch/tenant-data-security/research.md` (new, 393 lines) · `change-reports/2026-11-24-tenant-data-security-research.md` (this report) |
| **Counts** | +393 / −0 for the findings file, plus this report |
| **Audited commit** | `1be501e381` (56 commits behind the local `origin/main`) |

## 2. What was asked / what was done

**Asked:** travel the codebase and work out how to make sure a company's data is secured and safe when that company moves onto the platform.

**Done:** a read-only audit in seven parts, followed by a verification pass.

1. **Seven parallel analysts**, each on one area: authentication and sessions; the permissions model; a route-by-route isolation sweep; encryption, storage, secrets and infrastructure; third-party data flows; data lifecycle; execution isolation.
2. **First-hand checks by the lead** on the areas no analyst owned: internal service authentication, network trust zones, browser security headers, and the customer-facing legal pages.
3. **Verification.** Every High-or-above claim from the seven reports was re-read in the code before being included. This step corrected two analyst errors and widened one finding.
4. **Two live lookups** (DNS and one HTTP request each) to settle who owns a login-callback hostname.
5. **One findings file**, evidence-tagged, with a ranked fix list, a data-flow table, a lifecycle table, an onboarding checklist and a two-tenant test.

No product code, Terraform or configuration was changed. Nothing was exploited.

## 3. Walkthrough

### `.scratch/tenant-data-security/research.md` — new file (one added-file hunk)

**Code:** a Markdown report with ten sections — bottom line; protections that already exist; fixes ranked P0 to P4; data lifecycle; operator access; what can and cannot be told to a customer; onboarding checklist; two-tenant test; unverified items; method and caveats. Every claim carries a `path:line` and one of three tags: **[V]** re-read by the lead (49), **[A]** verified by the analyst with cited evidence and not re-read (60), **[live]** checked against the running system (2).

**Logic:** the question is a customer-trust question, so the file is ordered by what would hurt a company most, not by component. First whether one company can reach another (P0), then what a regular member can do inside one company (P1), then what the operator has promised about deletion, retention and audit (P2), then infrastructure resilience (P3), then where data leaves the AWS account (P4). The "what already protects" table comes before the gaps so the owner knows what he can rely on.

**Technical:** the file is a static document with no runtime effect. It contains no secret values. Its line references are pinned to commit `1be501e381` and will drift as the code changes.

The section that answers the question most directly is §3.1, the three P0 findings:

| # | Finding | State |
|---|---|---|
| P0-1 | The portal login relay keeps one login session per site for the whole platform and does not check who is calling | Verified in code |
| P0-2 | The login-callback proxy forwards login codes to an allow-list containing a hostname that currently has no owner | Verified in code; one precondition (the WorkOS redirect allow-list) could not be checked from the repository |
| P0-3 | Tenant-supplied addresses are fetched from inside the private network, where `core-api` and `oauth` accept unauthenticated calls | Verified in code; not exploited |

## 4. Architecture impact

No module, route, schema or configuration changes. The audit changes no behaviour.

The diagram below records where the audit found risk on the path tenant data takes. Only components that exist in the code are shown; the numbered edges are the P0 findings.

```mermaid
flowchart LR
  U[Member or agent] -->|HTTPS| ALB[ALB api.prossimatech.com]
  ALB --> FA[front-api]
  FA --> DB[(RDS)]
  FA --> S3[(S3, SSE-KMS)]
  FA --> OS[(OpenSearch)]
  W[front-workers] --> DB
  W --> TR[(LLM traces bucket, no expiry)]
  W -->|model calls| LIT[LiteLLM] --> BR[Amazon Bedrock]
  W -->|GLM 5.3| ZAI[Z.ai]
  W -->|browse| BL[Browserless US]
  W -->|search| FC[Firecrawl]
  W -->|notifications| NOVU[Novu]
  W -->|sandboxes| E2B[E2B cloud]
  FA -->|"1 tenant-supplied URL, direct fetch"| NET[Private network]
  NET -->|"3 no auth"| CORE[core-api]
  NET -->|"3 no auth"| OA[oauth]
  NET -->|"2 no auth, one shared session"| WS[web-session sidecar]
  WS --> BL
  U -.->|"login code"| CB[Callback proxy] -.->|"4 allow-listed host"| EXT[Unowned hostname]
```

| Edge | Finding |
|---|---|
| 1 | `untrustedFetch` falls back to a direct fetch; the private-address guard is called on two routes only (P0-3) |
| 2 | The login relay has no caller authentication and one session per site (P0-1) |
| 3 | `core-api` and `oauth` run with `DISABLE_API_KEY_CHECK=true`, inside one shared security group (P0-3) |
| 4 | The callback allow-list trusts `uday-for-outlook.vercel.app`, which returns `DEPLOYMENT_NOT_FOUND` (P0-2) |

## 5. Pros and cons

**Pros**

- Every High-or-above claim was re-read by the lead, so the top of the fix list is not resting on a single reading.
- The verification pass paid for itself: it corrected an analyst who reported API keys as hashed (they are stored in plaintext, `front/lib/resources/key_resource.ts:64-71`) and one who looked for the credential store outside the repository (it is in `core/src/oauth`, where the missing delete route was confirmed, `core/src/oauth/app.rs:660-687`). It also widened the OAuth-token finding from Drive to any tool id (`front-api/routes/w/[wId]/google_drive/picker_token.ts:15`).
- The evidence tags let a reader see at a glance which statements were re-read and which rest on one analyst's reading.
- The isolation sweep gives a concrete, favourable result the owner can use: 76 handlers traced, no company-to-company path found.
- Two live lookups turned an "unverified ownership" note into a dated fact.

**Cons**

- Static reading only. Nothing was exploited, so "verified in code" means the code path permits it, not that it was demonstrated.
- The checkout audited is a docs branch 56 commits behind `main`. Two analysts reported the audited files unchanged there; this was not re-checked file by file.
- 60 statements are tagged **[A]** and were not re-read.
- The sweep deep-traced 76 of 500 handler registrations. Routes outside `/api/w`, analytics query scoping and the remaining public API handlers were not opened (§9, item 11 of the findings file).
- Terraform describes configuration, not live state.
- Severity labels are judgement calls about onboarding a company; another reviewer could rank P1 and P2 differently.
- At 393 lines the file is long. Sections 7 and 8 are the working parts; the rest is evidence.

## 6. Risks and follow-ups

- **The P0 findings are open until fixed.** Until P0-1 is fixed, the `web_session_tools` flag should stay off for any second company. P0-2 needs one dashboard check (WorkOS "Allowed redirect URIs") and a small code change.
- **The cheapest high-value fixes** are all size S: the callback allow-list, the private-address guard inside `untrustedFetch`, the token route, the two file-download routes, and `checkFileAccess`.
- **The findings file is untracked** under `.scratch/`. It will not survive a clean of untracked files; commit it if it is to be kept.
- **Another session is editing the working tree.** During the audit, files under `front/components/assistant` and `front/hooks` changed, with staged deletions under `agent_browser/`. They are unrelated to this task and were not touched. Anyone committing on this branch should check what they are staging.
- **Follow-up work this audit does not do:** a penetration test; a restore drill; the credential-store cleanup; the privacy-policy rewrite.

## 7. Verification

| Check | Command or method | Result |
|---|---|---|
| No tracked file changed by this task | `git status --short \| grep -v '^??'` | 12 entries, all under `front/components/assistant`, `front/hooks`, `front/lib/client/greetings.ts`; last modified at 23:36 IST while no analyst was running, and one analyst had already reported seeing them during its own run |
| Every cited path exists | script over backticked paths in the findings file | 2 flagged: `terms.html` (shorthand, now written in full) and `test.html` (a hypothetical test file); no real misses |
| Plan audit-log flags | `rg -n "isAuditLogsAllowed" front/lib/plans/*.ts` | 13 plans: 12 `false`, 1 `true` (`credit_priced_plans.ts:161`) |
| Line numbers re-pinned | `grep -n` on `rate_limiter.ts`, `branding/index.ts`, `http_client/tools/index.ts`, `cloudtrail.tf`, `egress.tf`, `terraform.tfvars` | 3 citations corrected in the findings file |
| Callback hostname ownership | one HTTPS request to each of two public hostnames | `uday-for-outlook.vercel.app` → `404`, `x-vercel-error: DEPLOYMENT_NOT_FOUND`; `dust-for-outlook.vercel.app` → `200` |
| Committed dev keys vs production | local script, boolean output only | 30 secret-shaped values in `.env.local-docker`; 0 found in any `.env.aws-prod-*.local` file |
| Evidence tags | `grep -o` counts | [V] 49, [A] 60, [live] 2 |

**Not run:** tests, builds, typecheckers (no code changed); any request to the platform; any database or AWS call; any penetration test.
