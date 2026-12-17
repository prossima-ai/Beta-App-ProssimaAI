# Change report — WhatsApp probe harness + Meta runway wizard

## 1. Header

| | |
|---|---|
| **Task** | "Go ahead with probe session and then script for meta runaway [runway]" — work the [live probe ticket](https://github.com/prossima-ai/Beta-App-ProssimaAI/issues/432) as far as possible without operator input, then build the wizard script for the [Meta Tech Provider runway](https://github.com/prossima-ai/Beta-App-ProssimaAI/issues/431). |
| **Date** | 2026-11-14 |
| **Branch** | `ws-4/sbx-sts-chaining-fix` (working tree; nothing committed) |
| **Range** | Uncommitted. No tracked repo file modified. |
| **Files** | NEW: `.scratch/whatsapp/probe/{probe.ts,.env.example,README.md}`, `.scratch/whatsapp/probe/bin/cloudflared` (binary), `.scratch/whatsapp/runway/meta_runway.sh`, `.scratch/whatsapp/issues/{t431-status.md,t432-status.md}` |
| **Counts** | +~700 lines authored (probe.ts ~480, meta_runway.sh stages ~230, README/env/checklists the rest) / −0 |
| **Tracker** | #432 assigned to AvanishProssima + status comment ([…91344](https://github.com/prossima-ai/Beta-App-ProssimaAI/issues/432#issuecomment-6883991344)); #431 wizard-ready comment ([…017474](https://github.com/prossima-ai/Beta-App-ProssimaAI/issues/431#issuecomment-6884017474)). Both remain OPEN (operator legs pending). |

## 2. What was asked / what was done

**Asked:** Run the probe session (wayfinder "work through the map" on the live-probe ticket), then produce the script for the Meta runway ticket.

**Done:** The probe's Meta-console leg needs the operator (no Meta app exists yet), so the session was spent making everything downstream of that leg executable, then arming the runway the same way: (1) claimed the probe ticket; (2) built a zero-dependency probe harness covering all ten checklist legs — including the insight that the **131047 window-gate leg needs no 24h wait** (a fresh recipient with zero inbound produces the same error immediately) — smoke-tested its gates; (3) authored the 10-stage interactive runway wizard per the /wizard skill; (4) posted precise operator instructions on both tickets.

## 3. Walkthrough

### `.scratch/whatsapp/probe/probe.ts` — new file (the probe harness)

**Code:** single TypeScript file run via the repo-root tsx; Node 24, stdlib only (`crypto`/`http`/`fs`/`child_process`, global fetch). Subcommands: `env`, `webhook` (GET `hub.challenge` handshake with verify-token check; POST with timing-safe `X-Hub-Signature-256` HMAC-SHA256 compare over the raw body; fast-200 then live console hints for inbound messages/statuses; auto-launches the cloudflared quick tunnel and prints the public URL), `templates-create`/`templates-status` (4 utility templates × `en`+`hi` with required example values; status poll includes the `category` vs `correct_category` **drift watch**), `send-template`, `send-text` (verdict labels PASS when it fails with **131047** — the window-gate leg), `send-bad-recipient` (131026 leg, skipped cleanly when `WA_PROBE_BAD_NUMBER` unset), `markread` (mark-read + typing indicator in one call), `media-fetch` (metadata + authenticated download inside the 5-minute URL expiry), `rate` (3 sends ~1s apart to one recipient), `wait-inbound` (polls the webhook JSONL for a matching inbound; records STOP into a stop-list file that all send commands then **refuse** to message), `report` (full evidence dump + duplicate-webhook-payload count). All legs append to `evidence/probe.jsonl`; secrets stay in `.env` and are masked (`mask()`) everywhere.
**Logic:** each leg maps 1:1 to a decision ticket (the README's run-order table states the mapping); the harness refuses STOP-ed numbers so the consent-revocation decision (D2) is exercised by the harness itself, not just observed; the 131047-on-fresh-recipient trick removes the ticket's only 24-hour wait.
**Technical:** no deps ⇒ nothing to install on the loaded box (the npm-ci OOM gotcha); the webhook receiver answers 200 before any processing (Meta retry avoidance per research §6); the `wait-inbound` leg polls the evidence file (offset-free full re-scan per tick — fine at probe scale, noted as such); lazy `loadConfig()` so `usage` prints without `.env` (fixed after the first run showed the config gate firing on the no-arg path).

### `.scratch/whatsapp/probe/bin/cloudflared` — binary (2026.11.0)

**Code:** official Cloudflare quick-tunnel binary, linux-amd64, downloaded from the GitHub release. **Logic:** dev-mode webhooks still demand a valid-TLS HTTPS URL; the quick tunnel provides one with no account and no prod changes. **Technical:** untracked binary in scratch (per the untrusted-download rule it lives in its own dir, executed by explicit path only).

### `.scratch/whatsapp/probe/{.env.example,README.md}` — new files

**Code:** config template with per-key dashboard provenance; README = operator checklist (leg A: app creation, test number, 5-recipient allow-list, `.env` fill, webhook paste) + the 13-step agent run order with the leg→decision mapping. **Logic:** the ticket comment links this; the operator never needs the chat transcript. **Technical:** `.env` remains gitignored-by-convention (`.scratch/` untracked) and the checklist states values never get pasted into issues.

### `.scratch/whatsapp/runway/meta_runway.sh` — new file (the wizard)

**Code:** the /wizard skill's `template.sh` with the library untouched and 10 authored stages below the marker (`TOTAL_STAGES=10`, `ENV_FILE` redirected to the script dir). Stages: app+portfolio (captures App ID/Secret), system-user permanent token (hidden), Tech Provider application, Business Verification, App Review Advanced Access (both scopes, screencast guidance), payment method, INR billing election (deadline 2026-12-31), timezone Asia/Kolkata, webhook verify token (**generated** via `openssl rand -hex 16` with a urandom fallback), Embedded Signup v4 readiness recap. Values: 5 keys → `.scratch/whatsapp/runway/.env`; **no `set_secret` calls** — verified nothing in CI references WhatsApp values yet.
**Logic:** stages mirror ticket #431's checklist in dependency order; idempotent `write_env` upserts make re-runs safe as Meta's asynchronous approvals land.
**Technical:** `bash -n` clean; shellcheck unavailable on this host (noted, not run); static trace confirms every captured value lands in `.env` and stage count matches; the honest-UI caveat is encoded where Meta's console path has churned (stage 3 warns to search if the entry point moved) rather than inventing menu paths.

### `.scratch/whatsapp/issues/{t431,t432}-status.md` — staging files for the ticket comments (posted).

## 4. Architecture impact

None on shipped code. Position in the effort:

```mermaid
flowchart LR
  subgraph thisSession[this session — armed]
    P[probe.ts harness + cloudflared<br/>+ operator checklist] -->|unblocks| L432[“Live probe” #432 OPEN, claimed]
    W[meta_runway.sh wizard] -->|unblocks| L431[“Meta runway” #431 OPEN]
  end
  L432 -->|findings reopen decisions if docs lie| MAP[Wayfinder map #425]
  L431 -->|Advanced Access + verification| ROLL[real-workspace rollout]
  MAP -->|after both close| SPEC[/to-spec effort — next]
```

## 5. Pros and cons

**Pros**
- The operator's entire leg is now two checklists with zero ambiguity: ~15 min of Meta console for the probe (dev mode, no review), then the wizard for the runway — re-runnable as Meta's async decisions land.
- The 131047-on-fresh-recipient insight collapses the probe's only timed wait to zero; every leg is now runnable the same day the operator fills `.env`.
- Zero-dependency harness dodges the npm-install-on-this-box class of failures entirely.
- STOP-refusal in the harness exercises decision D2's mechanics live, and the duplicate-webhook count in `report` feeds the spec's idempotency design directly.

**Cons**
- The webhook receiver was smoke-tested against a mirror implementation (handshake 200/403, HMAC 200/401) rather than through Meta itself — the real handshake gets its first exercise when the operator pastes the tunnel URL.
- `wait-inbound` re-scans the whole events file per tick (fine at probe scale, not a production pattern — noted in the file).
- Meta console UI churn is hedged with warnings (stage 3/7) instead of certainty; the wizard may need a one-line edit if Meta moved a menu.

## 6. Risks & follow-ups

- **Operator leg A is the only blocker for the probe** — until `.env` is filled, no leg runs; the ticket's clock starts when they do it.
- Temporary token (~24h) means probe sessions after day one need a dashboard regeneration first (stated in `.env.example`).
- The runway's App Review (stage 5) remains the weeks-long pole; the wizard deliberately supports partial completion + re-run.
- Next map step after both tickets resolve: `/to-spec`.

## 7. Verification

- `tsx probe.ts` (no args) → usage, **exit 1**; `tsx probe.ts env` without `.env` → config error, **exit 2**; bogus command → **exit 2** (all measured with `echo $?` after redirecting output, not through a pipe).
- Webhook logic (mirror of the harness algorithm): good verify token → challenge echoed; bad token → **403**; good `X-Hub-Signature-256` → **200**; bad → **401** (curl against a live local listener).
- `cloudflared --version` → **2026.11.0**.
- `bash -n meta_runway.sh` → clean; stage count `grep -c '^stage '` = **10** = `TOTAL_STAGES`; value trace: 5 `write_env` targets, 0 `set_secret` (intended); generated-token line renders exactly `tr -d ' \n'`.
- Not run (by design): the wizard end-to-end (opens browsers, blocks on human input — skill forbids self-running); the probe's live legs (await operator `.env`).
