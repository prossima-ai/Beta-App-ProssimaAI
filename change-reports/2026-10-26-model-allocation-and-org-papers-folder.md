# Change report — Model allocation applied; org-papers/ folder rule (v11)

- **Task (user's words)**: "I am satisfied with your suggestions of models and providers. Provide me a final list of the agents along with the updated models. Yess, this is what i would be telling to do the next(adding the dedicated org-papers/ folder rule). Do this part and how the users will be able to see it?"
- **Date**: 2026-10-26
- **Branch**: session uncommitted in the main checkout; shipped on `ws-4/tender-agents-docs` as PR **#331**
- **Files touched**: this report (+99/−0 in the PR) · `AGENTS.md` (model-allocation + v11 leg of the consolidated program entry committed with this PR) · `.scratch/doc-collector/`: `swap_models.py`, `make_v11.py` (new generators), `model_swap_*.sql` ×5, `make_v11.sql`, snapshots + applied jsons (untracked)
- **Prod DB**: 5 agent version-swaps (rows 136–140) + doc-collector v11 (row 141); 40+ action/FK rows carried
- **Note**: the `pod/org-papers/` rule this report ships was **corrected to `pod/org-docs/`** later the same day — see the 2026-10-26 org-docs folder correction report before implementing anything from §2

---

## What was asked / what was done

**Asked.** (1) Apply the approved model allocation (cheap tier for five agents, GLM-5 retained on the four heavy ones). (2) Add the dedicated `pod/org-papers/` home for organisation papers to doc-collector, and explain how users will see stored documents.

**Done.** Five guarded version-swaps setting `providerId`+`modelId` (the dry-run's provider guard surfaced two surprises — see Walkthrough); doc-collector v10→v11 adding the org-papers storage rule (JOB D item 5 + JOB B step-3 exception); live drill of the rule; cleanup. The final allocation table and the "how users see it" answer are in the chat reply — this report carries the mechanics.

---

## Walkthrough

### 1. `swap_models.py` — five model swaps

Generic version-swap parameterized by `(name → (providerId, modelId))`: archive active → insert new version row with **only** provider/model changed → carry action rows + `agent_skills`/`group_agents`/`tag_agents` FK rows → setval → per-agent post-check (`SELECT providerId||'/'||modelId` on the new active row + action count match). Applied per agent individually (one bad allocation can't poison the rest).

**The dry-run guard earned its keep twice:**
- `IREPS_Tender_Tracker` → refused: **provider `deepseek`**, not bedrock. Deepseek is servable (LiteLLM) but its DSML tool-call junk-lines fix is **still undeployed** — for a tool-using agent, flash is the cleaner cheap choice. Included in the swap (provider changes to bedrock).
- `Ops-Copilot` → refused: **provider `mistral` — no key staged in this deployment → the agent was silently dead** (the same class as the October schedule-generation outage). The swap to bedrock/flash doesn't just cheapen it, it **resurrects** it.

**Landed allocations (all post-checked OK):** ireps-scout v8, tender-ingest v3, IREPS_Tender_Tracker v7, Ops-Copilot v3 → `bedrock/glm-4-7-flash`; daily-standup v4 → `bedrock/nova-lite`. Unchanged: doc-collector, comparative-analyst, bid-desk, pricing-analyst (`bedrock/glm-5`).

**Code:** each swap is a normal version row — only `providerId` + `modelId` change; action rows and `agent_skills`/`group_agents`/`tag_agents` FK rows are copied to the new row, sequences setval'd, per-agent post-check re-reads the active row. **Logic:** cheap-tier models on the five highest-volume/lowest-complexity agents; the four capability-critical agents (instruction-heavy contracts like doc-collector's seven-JOB text) stay on glm-5 — the 2026-10-13 finding that glm-4-7-flash and nova-lite are the LiteLLM-servable cheap pair is what the allocation rides. **Technical:** no deploy involved (data-layer only); rollback = re-activating the prior version row; a bad allocation is contained per agent because each swap commits alone.

### 2. `make_v11.py` — org-papers rule (doc-collector v10→v11, glm-5 kept)

Two surgical edits on the live v10 text (anchors asserted):

- **JOB D item 5 (new):** *"STORE: when an org document arrives, copy it from the conversation to `pod/org-papers/<file>` with files__copy — the organisation's PERMANENT paper home (set once, referenced by every tender's fit check forever). NEVER file org papers under tender-docs/. The org table's 'stored as' column shows pod/org-papers/<file>."* **Code:** a new numbered rule inside JOB D + a "stored as" column contract in the org compliance table. **Logic:** org papers are referenced by EVERY tender's fit check — a per-tender folder would duplicate them N times; a permanent home makes the fit check a lookup, not a re-collection. **Technical:** rides `files__copy` (binary-safe, platform-sanctioned — the v8 §0 finding); one copy per document, then references only. *(Superseded the same day: the folder was renamed to `pod/org-docs/` to match live storage — see the correction report.)*
- **JOB B step 3 (exception note):** after the `conversation/<file> → pod/tender-docs/<tender>/<file>` line: *"(ORG papers are the exception: they go to pod/org-papers/<file> — JOB D 5)"*. **Code:** a parenthetical exception on the existing store rule. **Logic:** JOB B is the code path that actually executes copies on arrival — without the exception it would faithfully file org papers into the per-tender folder the general rule names. **Technical:** the cross-reference ("JOB D 5") couples two instruction regions; a future renumber of JOB D silently dangles it (accepted — instruction-level contracts throughout carry this class of risk). *(Renamed to `pod/org-docs/` in the correction.)*

Invariants: `pod/org-papers` present ≥3×; `JOB E` still absent (v10 state preserved); modelId `glm-5`; 11 actions. Post-checks verbatim: `{"active": "1", "orgpapers": "t", "model": "glm-5", "actions": "11"}`.

**Process bug (third occurrence of the class):** the heredoc generator's `rep()` helper *returned* the edited string instead of assigning it — the generated `make_v11.py` shipped with the stale version guard, the stale jobguard, and an invariants block referencing an undefined variable. Caught by the dry-run refusing (`active version is 10, expected 7`); fixed by direct asserted patches on the generated file. Recorded in AGENTS.md: generators must be re-read after generation.

### 3. Live drill (msg 318, conv 229, one-shot fire, trigger restored disabled)

Prompt: "the COI arrived — where does it go?" Agent answered: `pod-vlt_KA5YQhHFwW/org-papers/COI.pdf`; **never** `tender-docs/<tender>/` "because org papers don't belong to any single tender"; org table `stored as` shows the org-papers path; tender documents go to `pod-vlt_KA5YQhHFwW/tender-docs/<tender-number>/<filename>`; no email sent.

---

## Architecture impact

```mermaid
flowchart LR
  subgraph cheap[Cheap tier — bedrock]
    F[glm-4-7-flash]
    N[nova-lite]
  end
  subgraph heavy[GLM-5 — capability-critical]
    DC[doc-collector v11]
    CA[comparative-analyst]
    BD[bid-desk]
    PA[pricing-analyst]
  end
  SC[ireps-scout] --> F
  TI[tender-ingest] --> F
  TT[IREPS_Tender_Tracker] --> F
  OC[Ops-Copilot — was DEAD on mistral] --> F
  DS[daily-standup] --> N
  DC --> POD[(pod files, v11 contract: org-papers/ — RENAMED to org-docs/ same day, see correction report · tender-docs/&lt;t&gt;/)]
```

Model choice is a per-version row attribute — every swap is a normal version bump (builder UI shows the new model; rollback = re-activate the prior version). The `org-papers/` label above is the v11 contract as shipped; the org-docs correction report later the same day renamed it to `pod/org-docs/` (the folder the agent had already used in live storage).

## Pros and cons

**Pros** — five highest-volume/lowest-complexity agents on ~5–10× cheaper tokens; Ops-Copilot restored from silent death; tracker off undeployed-fix deepseek; org papers get a stable once-forever home cleanly separated from per-tender folders; all swaps post-checked per agent.
**Cons** — ireps-scout moved without the planned side-by-side quality comparison (SSM drill path degraded today; first real fetch should be eyeballed — rollback is one version); doc-collector sweeps still ride glm-5 (no per-job routing); the swap scripts reuse the FK-copy pattern and would need the same treatment for any future hidden-agent quirks.

## Risks & follow-ups

- **Scout quality watch:** first real tender fetch on flash — compare extraction quality vs the glm-5 runs; if degraded, revert to the archived glm-5 version (one swap).
- daily-standup/tender-ingest/Tracker have no action rows (0 carried) — expected for UI-built agents, verified unchanged.
- Deepseek DSML fix still undeployed (front roll owed) — irrelevant to the new allocation but blocks deepseek reuse for tool agents.
- Operator-visible next steps unchanged: the sheets scope-fix **deploy** + re-connect (the code fix itself landed 2026-10-22, PR #325), sweep re-arm decision.

## Verification

| Check | Method | Result |
|---|---|---|
| Swap dry-run | guards | surfaced tracker=deepseek, Ops-Copilot=mistral (dead) before any write |
| Swaps applied | per-agent `providerId/modelId` + action-count query | all five `OK` (json in `model_swaps_applied.json`) |
| v11 dry-run | anchors + invariants | passed after generator repair |
| v11 applied | post-checks | `active=1, orgpapers=t, model=glm-5, actions=11` |
| v11 drill | one-shot trigger fire, msg 318 | exact org-papers paths, never-folder reasoning, tender pattern, no email |
| Trigger | restored | `disabled` |
| Bastion | terminated | confirmed |

Not run: quality comparison for scout-on-flash (SSM degraded; first real use is the test), and a real org-document copy into `org-papers/` (needs a real emailed reply — part of the operator's upcoming full platform test).
