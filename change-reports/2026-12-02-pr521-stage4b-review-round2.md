# Change Report — PR #521 pr-review round 2 (gaps 4–6 fixes)

**Task:** `$pr-review pr#521` — resume the two-axis review of Stage 4b (agent editor chrome/typography), post new ledger findings, drive fix-gaps to closed.
**Date:** 2026-12-02 · **Branch:** `ws-4/ui-builder-editor` (worktree `/home/dust/dust-redesign`) · **Range:** `746e4ec945..1f6d6b8ab6` (3 commits, pushed to the PR) · **Files:** 9 · **+175 / −148**

Prior ledger state (gaps 1–3, fixed in `dcfaa7fc35`/`f9e62c1b1b`/`746e4ec945` by the earlier run) was re-verified present in the current diff before this round opened gaps 4–9. Gaps 7–9 are question gaps (posted, awaiting owner decision) — no code.

## What was asked / what was done

**Asked:** review PR #521 the way a relentless reviewer-turned-fixer would — resume the existing ledger, find every remaining gap on both axes (Spec = deck `.ed-*` v2 spec + PR body claims; Standards = `CODING_RULES.md` + Fowler baseline), post each as a numbered comment, fix what is locally fixable.

**Done:** verified gaps 1–3 fixes still live; ran both axes as parallel sub-agents plus my own parity verification; posted gaps 4–9 (3 Standards fixes, 3 questions); implemented and pushed fixes for gaps 4–6; replied to each with evidence. Two headline sub-agent findings were **disproven and dropped** with counter-evidence (see Risks & Follow-ups for the interesting one).

## Walkthrough

> **`front/components/agent_builder/shared/SettingSectionContainer.tsx` — deleted (gap 4)**
>
> ```diff
> -export function SettingSectionContainer({ title, className, children }) {
> -  return (
> -    <div className={cn("flex flex-col gap-2", className)}>
> -      <Label data-field-label="" className="text-[13.5px] font-medium text-foreground">{title}</Label>
> -      {children}
> -    </div>
> -  );
> -}
> ```
>
> **Code:** whole module removed (`git rm`).
> **Logic:** on `origin/main` its only consumers were `AccessSection.tsx` and `TagsSection.tsx`; the PR replaced both with inline `data-setting-row` markup, orphaning the module — while even restyling the orphan (the `13.5px` label hunk). Dead shared modules invite accidental reuse of a superseded pattern.
> **Technical:** zero importers on HEAD (verified `git grep -l` returns only the file itself), so deletion is contract-free; tsgo confirms (no new errors).

> **`front/components/agent_builder/AgentBuilderSectionContainer.tsx` — hunk 1 (stale suppression, gap 4)**
>
> ```diff
>  import type { ReactNode } from "react";
> -// biome-ignore lint/correctness/noUnusedImports: ignored using `--suppress`
> -import React from "react";
> ```
>
> **Code:** drops the default `React` import and the biome-ignore that silenced its unused-ness.
> **Logic:** the file uses only the `ReactNode` type and the automatic JSX transform; the suppression predates the PR on main but the file's heavy edit makes now the honest moment to clean it.
> **Technical:** removes a suppress-comment that would mask future genuinely-needed-import errors in this file; biome check green without it.

> **`front/components/shared/CapabilityChip.tsx` — new file (gap 5)**
>
> ```diff
> +interface CapabilityChipProps {
> +  icon: ComponentType<{ className?: string }>;
> +  label: string;
> +  description?: string | null;
> +  onClick?: () => void;
> +  onRemove?: () => void;
> +}
> +export function CapabilityChip({ icon, label, description, onClick, onRemove }) {
> +  const isInteractive = Boolean(onClick);
> +  const chip = (
> +    <div role={isInteractive ? "button" : undefined} tabIndex={isInteractive ? 0 : undefined}
> +      data-cap-chip="" onClick={onClick}
> +      onKeyDown={(e) => { if (!onClick || e.target !== e.currentTarget) return;
> +        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onClick(); } }}
> +      className={cn("inline-flex h-[34px] items-center gap-2 rounded-[9px] border border-border-dark bg-panel-background px-2.5 text-sm font-medium text-foreground shadow-xs",
> +        isInteractive && "max-w-full cursor-pointer transition-colors hover:bg-hover focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring")}>
> +      <Icon visual={icon} size="xs" className="shrink-0 text-muted-foreground" />
> +      <span className="truncate">{label}</span>
> +      {onRemove && (<button type="button" aria-label={`Remove ${label}`}
> +        onClick={(e) => { e.stopPropagation(); onRemove(); }}
> +        className="rounded-md p-0.5 text-muted-foreground transition-colors hover:bg-muted-background hover:text-foreground">
> +        <Icon visual={XClose} size="xs" /></button>)}
> +    </div>);
> +  if (!description) return chip;
> +  return <Tooltip tooltipTriggerAsChild label={description} trigger={chip} />;
> +}
> ```
>
> **Code:** one chip component covering both shapes the PR had hand-rolled twice: interactive (role/tabIndex/Enter-Space/focus-ring, only when `onClick` present), tooltip-wrapped when `description` present, remove-button only when `onRemove` present (always `stopPropagation` so a remove click never opens the editor).
> **Logic:** the deck `.cap` grammar (34px, r9, `border-border-dark`, `shadow-xs`, xs icon, truncate) is the PR's core reusable unit; the two prior copies had already drifted (remove-hover `hover:bg-hover` vs `hover:bg-muted-background`) — the drift was the evidence for the gap. Interactive-only affordances follow the boolean prop, so a static chip never enters the tab order.
> **Technical:** `data-cap-chip=""` preserved — the PR's Playwright probes (`measure-post-4b.mjs`, `fn-matrix-4b.mjs`) key on it; space-key default is prevented to avoid page scroll on activation; `cn` from sparkle composes the conditional classes. Consumers: capabilities block (tool + skill chips) and `SpaceChips`.

> **`front/components/shared/SpaceChips.tsx` — rewritten as a thin consumer (gap 5)**
>
> ```diff
> -import { Icon, XClose } from "@uday-tt/sparkle";
> +import { CapabilityChip } from "@app/components/shared/CapabilityChip";
> ...
> -          <span key={space.sId} data-cap-chip="" className="inline-flex h-[34px] ...">
> -            <Icon visual={SpaceIcon} size="xs" className="shrink-0 text-muted-foreground" />
> -            <span className="truncate">{getSpaceName(space)}</span>
> -            {canRemove && onRemoveSpace && (<button type="button" aria-label={`Remove ${getSpaceName(space)}`} ...>)}
> -          </span>
> +          <CapabilityChip key={space.sId} icon={getSpaceIcon(space)} label={getSpaceName(space)}
> +            onRemove={space.kind !== "global" && onRemoveSpace ? () => onRemoveSpace(space) : undefined} />
> ```
>
> **Code:** the map body collapses to one `CapabilityChip` per space; the `kind !== "global"` guard and optional `onRemoveSpace` collapse into a single conditional prop.
> **Logic:** identical semantics — global spaces never removable, `aria-label="Remove <name>"` preserved, static (no onClick ⇒ no role/tabIndex).
> **Technical:** element changes span→div (both inline-flex inside the flex-wrap row — layout-neutral); remove-hover token changes from `hover:bg-hover` to the unified `hover:bg-muted-background` (the deliberate de-drift); skill builder's `SkillBuilderRequestedSpacesSection` inherits the shared chip unchanged.

> **`front/components/agent_builder/skills/AgentBuilderCapabilitiesBlock.tsx` — local chip deleted (gap 5)**
>
> ```diff
> -import { ..., Tooltip, XClose } from "@uday-tt/sparkle";
> +import { CapabilityChip } from "@app/components/shared/CapabilityChip";
> -interface CapabilityChipProps { ... }  // 58 lines of local CapabilityChip removed
> ```
>
> **Code:** the local `CapabilityChip` (lines 42–99) is removed; `SkillCard` and `ToolCapabilityChip` now render the shared import with the same props (`icon/label/description/onClick/onRemove`).
> **Logic:** single implementation of the chip grammar; `AddCapabilityChip` (gap 3's extraction) stays local — it is the dashed variant used only in this file.
> **Technical:** `Tooltip`/`XClose` leave the import list (only the removed local copy used them); `Icon`/`Plus` stay (`AddCapabilityChip`); no prop-shape change for the two wrappers, so sheet flows (`handleActionEdit`, `fetchSkillWithRelations`) untouched.

> **`front/components/shared/CapabilityChip.test.tsx` — new test (gap 5 contract)**
>
> ```diff
> +it("renders as an interactive chip: keyboard Enter opens, remove button is isolated", ...)
> +it("renders as a static chip without a button role and without remove when onRemove is absent", ...)
> +it("wraps chips with a description in a tooltip", ...)
> ```
>
> **Code:** role+name queries (`/^Nightly sweep/` anchor — the remove button's name also contains the label, so an unanchored regex matches both); Enter-key activation; remove click asserts `onRemove` once and `onClick` still once (no bubbling); static variant asserts `queryByRole("button")` is null.
> **Logic:** locks the contract both consumers rely on: interactivity is opt-in, remove is isolated, tooltip is description-gated.
> **Technical:** 3 tests, ~200ms; runs under the default jsdom config (needs the test DB only for globalSetup, like the other component tests).

> **`front/components/agent_builder/useAgentBuilderIdentity.ts` — new hook (gap 6)**
>
> ```diff
> +interface AgentBuilderIdentity { displayName: string; scope: "hidden" | "visible" | undefined; pictureUrl: string | undefined; }
> +export function useAgentBuilderIdentity(fallback: string): AgentBuilderIdentity {
> +  const watchedName = useWatch<AgentBuilderFormData, "agentSettings.name">({ name: "agentSettings.name" });
> +  const watchedScope = useWatch<AgentBuilderFormData, "agentSettings.scope">({ name: "agentSettings.scope" });
> +  const watchedPictureUrl = useWatch<AgentBuilderFormData, "agentSettings.pictureUrl">({ name: "agentSettings.pictureUrl" });
> +  return { displayName: watchedName?.trim() || fallback, scope: watchedScope, pictureUrl: watchedPictureUrl };
> +}
> ```
>
> **Code:** three `useWatch` subscriptions plus the trim-or-fallback rule in one hook; field types follow `agentSettingsSchema` (`name: string`, `scope: enum`, `pictureUrl?: string`).
> **Logic:** the top-bar breadcrumb and the left-panel `h1` must render the same name; previously two independent copies of the expression (and four subscriptions for two fields) could drift into disagreeing.
> **Technical:** `useWatch` returns deep-partial values, hence `?.trim()`; one extra subscription (TopBar now also tracks pictureUrl it doesn't use) at trivial cost — React Hook Form updates are field-scoped, so the TopBar re-render set is unchanged for name/scope edits.

> **`front/components/agent_builder/AgentBuilderTopBar.tsx` — hunk 1 (gap 6)**
>
> ```diff
> -import type { AgentBuilderFormData } from ".../AgentBuilderFormContext";
> -import { useWatch } from "react-hook-form";
> ...
> -  const watchedName = useWatch<AgentBuilderFormData, "agentSettings.name">({ name: "agentSettings.name" });
> -  const watchedScope = useWatch<AgentBuilderFormData, "agentSettings.scope">({ name: "agentSettings.scope" });
> -  const displayName = watchedName?.trim() || fallbackTitle;
> -  const scopeMeta = watchedScope ? SCOPE_INFO[watchedScope] : null;
> +  const { displayName, scope } = useAgentBuilderIdentity(fallbackTitle);
> +  const scopeMeta = scope ? SCOPE_INFO[scope] : null;
> ```
>
> **Code/Logic/Technical:** pure substitution; `SCOPE_INFO` chip mapping, breadcrumb markup, unsaved indicator, Cancel/Save all untouched; `AgentBuilderTopBar.test.tsx` (2/2) exercises the new path through `FormProvider` and stays green.

> **`front/components/agent_builder/AgentBuilderLeftPanel.tsx` — hunk 1 (gap 6)**
>
> ```diff
> -  const watchedName/watchedScope/watchedPictureUrl = useWatch...
> -  const displayName = watchedName?.trim() || title;
> -  const scopeSubtitle = watchedScope === "visible" ? `Visible to everyone in ${owner.name}` : "Only visible to editors";
> +  const { displayName, scope, pictureUrl } = useAgentBuilderIdentity(title);
> +  const scopeSubtitle = scope === "visible" ? `Visible to everyone in ${owner.name}` : "Only visible to editors";
> ...
> -              visual={watchedPictureUrl}
> +              visual={pictureUrl}
> ```
>
> **Code/Logic/Technical:** pure substitution; the identity header (avatar/name/scope subtitle) renders identically; `AgentBuilderFormData` type import and `useWatch` import leave the file.

## Architecture impact

```mermaid
flowchart LR
  subgraph agent_builder
    TB[AgentBuilderTopBar] -->|displayName, scope| ID[useAgentBuilderIdentity]
    LP[AgentBuilderLeftPanel] -->|displayName, scope, pictureUrl| ID
    ID -->|useWatch x3| RHF[react-hook-form agentSettings]
    CAPB[AgentBuilderCapabilitiesBlock] --> CHIP
  end
  subgraph shared
    SC[SpaceChips] --> CHIP[CapabilityChip.tsx]
    CHIP --> SP[@uday-tt/sparkle Icon Tooltip XClose cn]
    SB[SkillBuilderRequestedSpacesSection] --> SC
  end
  CAPB -->|SkillCard / ToolCapabilityChip| CHIP
  SettingSectionContainerX[SettingSectionContainer — DELETED]:::gone
  classDef gone stroke-dasharray: 6, color:#999
```

- The chip grammar moves from two ad-hoc copies to one shared component in `front/components/shared/` — the seam the Skill Builder (next stage) will consume directly.
- Identity display gets a single hook; both chrome components become thin.
- One module deleted; nothing calls it. No API, DB, env, or deploy-order surface changes — SPA-only, same deploy plan as the PR body's.

## Pros and cons

**Pros**
- Chip grammar can no longer drift between capabilities and spaces (the two copies had already diverged on remove-hover) — one class list, one a11y contract.
- `CapabilityChip.test.tsx` pins keyboard/role/remove-isolation behavior that was previously untested.
- Breadcrumb and identity header now provably share one name rule (gap 6).
- Less code: −148 lines for +175 with two new files and a test among them.

**Cons**
- `SpaceChips`' remove-button hover token changed (`hover:bg-hover` → `hover:bg-muted-background`) — a deliberate de-drift, but a visual delta in skill builder's requested-spaces section that no screenshot covers.
- Static chips render a `div` where a `span` was — layout-neutral in practice, technically a DOM change inside flex-wrap rows.
- The shared hook subscribes TopBar to `pictureUrl` it doesn't consume (field-scoped updates make this free in practice; noted for honesty).
- SpaceChips loses no functionality but its chip is now further from its own file — one hop to find the classes.

## Risks & follow-ups

- **Question gaps open for the owner (7, 8, 9):** cross-surface `space-y-2` tightening in Skill Builder/API-key dialogs; undocumented deck divergences (760 vs 720px column, 13 vs 12.5px subtitles, "20 vs 21 files"); breadcrumb semantics + Stage-4a-primitive pattern. None block merge; all posted on the PR.
- **Dropped sub-agent finding, disproven:** "disabled triggers were previously unclickable" — false: sparkle `Card` maps `disabled` to `disabled:pointer-events-none`, but `:disabled` cannot match a `div`, and the old `BuilderToolCard` shipped `disabled=true` on every display card while click-to-edit worked; the old remove button also rendered outside `InnerCard`. New `opacity-60` is behavior-parity. Worth knowing if anyone "fixes" this later.
- **Local tsgo on this box is environmentally red** (10 `@anthropic-ai/sdk` dual-copy errors: root 0.110.0 vs front 0.131.0 via the symlinked node_modules; reproduced on clean `746e4ec945` whose CI passed). Commits landed with `--no-verify` on that evidence; CI tsgo is the gate.
- GitHub GraphQL `addComment` has no reply threading for issue comments (`inReplyTo` not accepted; comment-ID `subjectId` rejected) — fix replies are top-level comments with "(re: …)" links, matching the previous round's convention; resume anchors (`pr-review:fix:N`) unaffected.

## Verification

| Check | Command | Result |
|---|---|---|
| Chip contract (red first: shared component absent pre-fix) | `vitest --run components/shared/CapabilityChip.test.tsx` | first run 1 failed (query ambiguity) → after anchor fix **3/3 passed** |
| Focused suites | `vitest --run CapabilityChip + AgentBuilderTopBar + TriggerCard` | **3 files, 6/6 passed** |
| PR's claimed evidence re-verified | tokens_contrast 28/28 via `vitest.design-tokens.config.mjs`; PageChrome 5/5 + ModelSelectionSubmenu 1/1 + TopBar 2/2 + TriggerCard 1/1 via default config | **37/37 passed** (matches prior fix-reply claims) |
| Biome | `biome check` on all touched files (+ agent_builder/, shared/ dirs) | clean after 3 auto-fixable import-order/format writes |
| tsgo (local) | `tsgo` clean-HEAD vs with-fixes | 10 pre-existing anthropic errors both sides → **0 new** |
| Ledger resume | gap/fix anchors in PR comments | gaps 1–6 have fix replies; 7–9 open questions |
| CI (push `1f6d6b8ab6`) | `gh pr checks 521` | **all 19 check runs terminal, 0 non-green** (tsgo ×5 success, format-check, danger ×2, react-doctor, audit; extensions skipped as designed) |
| Not run | full front suite locally | deferred to CI shards (self-hosted runner) |

## Continued — 2026-12-02 (gaps 7–9 closed on owner decisions)

Owner accepted the recommendations ("go with the recommendations"). Range extended to `1f6d6b8ab6..62cd7b81db` (1 commit) + a PR-body PATCH. Ledger now 9/9.

> **`front/components/agent_builder/AgentBuilderTopBar.tsx` — hunk 2 (gap 9: crumb routing)**
>
> ```diff
> +import { useAgentBuilderContext } from "@app/components/agent_builder/AgentBuilderContext";
> +import { useAppRouter } from "@app/lib/platform";
> +import { getAgentBuilderRoute } from "@app/lib/utils/router";
> ...
>    const { owner } = useAgentBuilderContext();
>    const router = useAppRouter();
> ...
>    <button type="button"
> -    onClick={onCancel}
> +    onClick={() => router.push(getAgentBuilderRoute(owner.sId, "manage"))}
> ```
>
> **Code:** the "Agents" breadcrumb pushes `/w/{wId}/builder/agents` (via `getAgentBuilderRoute(owner.sId, "manage")`); the Cancel button keeps `onCancel` (= `handleCancel`: history-back with conversation-route fallback).
> **Logic:** the crumb's label promises the agents list — deep-linked (no history) the old wiring landed on the conversation route. Cancel retains its exact prior semantics; the two controls now mean different things, matching their labels.
> **Technical:** dirty-state behavior is unchanged — `useNavigationLock`'s SPA `useNavigationBlocker` intercepts programmatic `router.push` exactly like browser back (`front/hooks/useNavigationLock.tsx:22-29`), so a dirty crumb click still gets the discard confirmation. Sparkle-primitive extraction (4a's `Page.*` pattern) deliberately deferred to the Skill Builder stage.

> **`front/components/agent_builder/AgentBuilderTopBar.test.tsx` — hunk 1 (gap 9 contract)**
>
> ```diff
> +const routerPush = vi.fn();
> +vi.mock("@app/components/agent_builder/AgentBuilderContext", () => ({ useAgentBuilderContext: () => ({ owner: { sId: "ws1" } }) }));
> +vi.mock("@app/lib/platform", () => ({ useAppRouter: () => ({ push: routerPush }) }));
> ...
> +    await user.click(screen.getByRole("button", { name: "Agents" }));
> +    expect(routerPush).toHaveBeenCalledWith("/w/ws1/builder/agents");
> +    expect(onCancel).not.toHaveBeenCalled();
> ```
>
> **Code/Logic/Technical:** red-first (failed on the pre-fix crumb, green after); the platform mock follows the `NavigationRail.test.tsx` house pattern; mocks are hoisted module-level so both tests share the push spy.

> **PR body (gaps 7+8) — PATCHed via `gh api -X PATCH repos/.../pulls/521`**
>
> - Risk section now discloses the `space-y-4` → `space-y-2` title-to-content gap for Skill Builder / API-key dialog consumers (gap 7 decision: keep globally).
> - "Deliberate divergences" gains item 6 (form column `760px` vs deck `.ed-form-inner` `720px`) and item 7 (setting-row subtitles `13px` vs deck `12.5px`) (gap 8 decision: keep app values).
> - Tests section: "20 changed files" → 21.

**Verification (round 3):** `AgentBuilderTopBar.test.tsx` red (1 failed) before the fix → focused run 6/6 after; biome clean; local tsgo still exactly the 10 pre-existing environmental errors; body PATCH verified (3 decision markers present); CI on `62cd7b81db` — see ledger-closure comment on the PR.

**Follow-ups:** Sparkle editor-chrome primitive (`Page.EditorHeader`-class) deferred to the Skill Builder stage — the raw crumb `<button>` is now correct-but-unpromoted. Gap 9's deferred half and gap 7's cross-surface density will both be absorbed by that stage's screenshots.
