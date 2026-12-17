# Change Report — Uday User Education Curriculum

## 1. Header

| | |
|---|---|
| **Task** | "Explore the whole web app and provide customized documents listing every feature we need to teach users — title + one-line description." |
| **Date** | 2026-10-30 |
| **Branch** | `ws-4/split-routing` (uncommitted work; docs only) |
| **Fixed point** | `HEAD` (a695c5b2) — all files below are new/untracked |
| **Files touched** | `user-education/README.md` + 12 module docs (13 new files); this report |
| **Counts** | +641 lines across `user-education/` (all additions, no deletions) |

## 2. What was asked / what was done

**Asked:** Uday is hard for users to learn. Explore the whole web app and produce well-customized documents listing every feature that needs teaching — each entry only a title and a one-line description (user explicitly named: creating an agent, pods, spaces, skills, etc.).

**Done:** Six parallel read-only Explore agents swept the codebase by feature area (chat, builder+skills, spaces/data/tools, pods+developers, admin, billing/onboarding), each returning feature inventories with exact UI strings and source-file citations. The results were curated, de-duplicated (~330 raw findings → ~300 entries), corrected for Uday-specific naming, and synthesized into a 12-module curriculum under `user-education/`, structured as three learning tracks (Everyone / Builder / Admin) plus a README index with a vocabulary cheat-sheet.

**Key customization decisions (from live code evidence, not Dust upstream docs):**
- **"Pod" in Uday = a shared project space** (Conversations/Tasks/Files/Settings tabs — `front/components/pod/`), NOT the Dust sandbox. The agent sandbox is branded **"Computer"**. Getting this wrong would have mis-taught the platform's core vocabulary.
- Default global agent is **@Uday** (`UdayBrand.tsx` rebrand); support contact in UI strings is ashish@prossimatech.com.
- Billing reflects this deployment's reality: **Free (500 lifetime credits) / Pro $30 (8,000 cr/mo) / Max $150 (40,000 cr/mo)** seats plus **₹2,499/₹9,999 Razorpay prepaid packs** — the #336/#337 work, documented as user-facing facts.
- Web Session tool documented with **IREPS** as this deployment's configured site.
- Legacy/notable absences noted or omitted deliberately: classic Conversation/Tables/Charts tabs no longer exist (frames replaced them); no golden-datasets UI; no delete-account UI.

## 3. Walkthrough

All 13 files are new; each is one logical "hunk" (add file). Per the skill's mechanical-hunk rule they get one line each in the table, then the shared structure is explained once through the three lenses.

| File | Adds | Content |
|---|---|---|
| `user-education/README.md` | 63 | Curriculum index: track/module tables, 17-term vocabulary cheat-sheet, notes for course builders |
| `user-education/01-getting-started.md` | 37 | 22 entries — login/invite/onboarding/verification/navigation |
| `user-education/02-chat-conversations.md` | 78 | 57 entries — sidebar, composing, message actions, agent collaboration, conversation management, frames & files |
| `user-education/03-pods.md` | 42 | 24 entries — Pod basics, conversations, tasks, files/banner, settings |
| `user-education/04-personal-settings.md` | 28 | 13 entries — profile, theme, notifications, personal usage, personal tools |
| `user-education/05-agents.md` | 77 | 47 entries — manage/create/instructions/advanced/scope/capabilities/settings/testing |
| `user-education/06-skills.md` | 40 | 25 entries — concepts, import, skill builder, self-improving |
| `user-education/07-knowledge-spaces.md` | 56 | 38 entries — spaces, folders/docs/tables, websites, connectors, file explorer |
| `user-education/08-tools-integrations.md` | 42 | 27 entries — tool concepts, add flows, internal tool catalog, management |
| `user-education/09-automation.md` | 31 | 16 entries — schedule triggers, webhooks, wake-ups, delegation |
| `user-education/10-computer.md` | 23 | 14 entries — in-chat sandbox surfaces + admin network/env controls |
| `user-education/11-workspace-admin.md` | 65 | 38 entries — members, groups, settings, governance, identity, providers, labs, developer admin pages |
| `user-education/12-billing-usage-analytics.md` | 59 | 35 entries — plans, ₹ packs, billing pages, usage admin, limit popups, analytics |

**Shared structure (applies to every file):**
- **Code:** each module is a Markdown file: H1 title, one-line italic track/scope statement, `##` section groupings, numbered `**Title** — description.` entries. Nothing executable; pure documentation.
- **Logic:** entries deliberately cross-reference modules instead of repeating each other (e.g. usage banner defined in 02, referenced from 12; trigger section summarized in 05, detailed in 09) — the invariant is "every user-visible feature appears exactly once as its own entry, with pointers elsewhere".
- **Technical:** titles reuse the exact UI strings the explorations verified in components (`"Get work done"`, `"Branch from here"`, `"Visibility control and available data"`, `"Run agents based on events"`…), so lessons match the screen. Flag/plan-gated features are noted inline (Computer kill-switch, governance-gated batch access, admin-only tools tab).

## 4. Architecture impact

None on runtime — documentation-only, no code, config, or build inputs touched (`front/`, `front-spa/`, workflows, Dockerfiles all untouched; build-aws's path filter sees zero image inputs).

Where it sits in the repo's information architecture:

```mermaid
flowchart LR
  subgraph sources[Code truth]
    FE[front/components/** UI strings]
    SPA[front-spa routes]
    LIB[front/lib catalogs<br/>connectors, MCP servers, plans]
  end
  EXPLORE[6 Explore agents<br/>read-only fan-out] --> SYNTH[This session:<br/>curate + rename to Uday vocabulary]
  SYNTH --> ED[user-education/<br/>README + 12 modules]
  ED --> LESSONS[Future lessons / tours<br/>help articles / onboarding]
```

Decay coupling to be aware of: the curriculum is a snapshot of UI strings as of 2026-10-30. Any rebrand, feature-flag flip, or new surface (e.g. #340 Stripe cleanup changing checkout copy) can drift entries from the UI.

## 5. Pros and cons

**Pros**
- Complete coverage: ~300 teachable entries across every route the SPA registers, each traceable to a cited component file during exploration.
- Uday-customized vocabulary (Pods ≠ sandbox, Computer, @Uday, ₹ packs, IREPS web session) — teaching docs that match this deployment, not upstream Dust.
- Three-track structure (Everyone/Builder/Admin) lets training be staged; modules are self-contained sections.
- Exact UI wording in titles → lessons match what users see, reducing learner friction.

**Cons**
- Untracked/uncommitted like the rest of the branch's working tree — must be committed deliberately (see Risks).
- No per-entry source-file citations kept in the docs (they were verification during synthesis, dropped for readability); future auditing means re-searching.
- One-line format is a ceiling by design: no steps, screenshots, or prerequisites — a course builder must expand each line.
- A few entries bundle sub-features to stay one-line (e.g. "Agents table columns" covers 8 columns in one entry).

## 6. Risks & follow-ups

- **Drift risk:** UI copy changes (rebrand waves, Razorpay #340 cleanup removing Stripe checkout strings) will silently stale modules 01/12. Follow-up: re-verify affected modules before running training; entries are grep-able against components.
- **Flag-dependent entries:** Computer features, transcripts, apps are flag/plan-gated and may be invisible in some workspaces — trainers should confirm flags before teaching modules 10/11.
- **Curated judgments:** merging duplicates and choosing track placement involved judgment; a reviewer may want to promote/demote entries (e.g. analytics could be its own module).
- Follow-up (optional): commit `user-education/` with a docs-only commit; add the directory to any docs-style path filters if the repo grows doc CI.

## 7. Verification

- `wc -l user-education/*.md` → 13 files, 641 total lines (all present; counts recorded in §3 table).
- `ls change-reports/` → directory exists with prior reports; this report follows the same naming pattern.
- Feature-accuracy verification = the six Explore agents' source-file citations during synthesis (e.g. `front/components/agent_builder/**`, `front/components/pod/**`, `front/lib/connector_providers.ts`); no runtime/UI tests exist or apply for Markdown docs — **not run** (none applicable).
- Cross-agent consistency checks that caught naming traps before writing: two independent agents converged on "Pod = shared project space" and "sandbox = Computer"; prepaid-pack ₹ prices corroborated against the Razorpay implementation history.
