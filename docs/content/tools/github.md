---
title: GitHub
description: Agents can search issues and PRs, read and update them, file new issues, comment, and manage discussions — once GitHub is connected.
order: 5
---

# GitHub

The GitHub tool lets an agent work in your repositories: search across issues and pull requests, read them in full, file and update issues, leave comments, work with discussions, and interact with organization projects.

## Connect first — by design

GitHub is unique among the connection tools in one respect: **until GitHub is connected, every single GitHub action refuses to run.** The agent gets a clear not-connected error and passes it on to you, with instructions to connect and then retry:

> GitHub is enabled but not connected. Connect GitHub in Settings > Tools (a personal connection resolves @me to your account; on a workspace connection @me resolves to the workspace app bot, so pass explicit usernames there), then retry.

This is deliberate. Without a connection, GitHub requests would run anonymously — public data would "work" while anything tied to your account (your issues, your org's private repos, `@me` searches) would silently return nothing. Refusing up front means you find out in one step, not after a confusing run.

So the flow is: ask the agent for something GitHub-ish → it tells you to connect → connect (see below) → ask again. After that the connection persists.

## Connecting

Authorization goes through GitHub's own OAuth screen:

- **Personal** — connect your GitHub account; the agent acts as you. `@me` in searches means *your* account: "issues assigned to me" just works.
- **Workspace** — an admin connects the workspace's GitHub integration; every member's agents use it. Here `@me` resolves to the workspace's app account, **not you** — tell the agent your GitHub username explicitly ("issues assigned to `<mylogin>`").

Admins can review and manage the workspace connection under [GitHub for admins](../admin/connections/github).

## Actions

**Reading and searching** (run automatically, no approval):

| Action | What it does |
|---|---|
| `search_advanced` | Search issues *and* pull requests with GitHub's advanced syntax — `AND`/`OR`, nested filters, `is:pr` / `is:issue`, `repo:`, `label:`, `assignee:`, … |
| `list_issues` | List a repository's issues, filterable by state and labels. |
| `get_issue` | Full details of one issue, with comments and labels. |
| `get_issue_custom_fields` | Project custom fields set on an issue. |
| `list_pull_requests` | List a repository's PRs by state (open/closed/merged). |
| `get_pull_request` | One PR in full: description, diff, comments, reviews, timeline. |
| `list_discussions` / `get_discussion` / `get_discussion_comments` | Browse and read repository discussions. |
| `list_discussion_categories` | The discussion categories available in a repo. |
| `list_organization_projects` | Open projects of an organization, with their fields/columns. |

**Writing** (ask approval; **Always allow** available):

| Action | What it does |
|---|---|
| `create_issue` | File a new issue, with assignees and labels. |
| `update_issue` | Change an issue's title, body, labels, assignees, milestone — or close/reopen it. |
| `comment_on_issue` | Comment on an issue. |
| `create_discussion` | Start a discussion in a category. |
| `comment_on_discussion` | Comment on (or reply within) a discussion. |
| `add_issue_to_project` | Add an issue to an organization project, optionally setting a field. |
| `create_pull_request_review` | Submit a PR review — approve, request changes, or comment, with optional inline line comments. **High stakes: asks every time.** |

Approval levels are explained in [Tools](.).

:::caution Reviews are high-stakes
Approving or requesting changes on a PR speaks for your team's process, so `create_pull_request_review` requires your approval on every single call — no always-allow shortcut.
:::

## Search recipes

`search_advanced` takes GitHub's advanced search syntax:

```
@agent Search our repo for open PRs touching the payments flow: is:pr is:open repo:acme/core payments
```

```
@agent What issues are assigned to me? is:issue is:open assignee:@me
```

On a **workspace** connection, make the user explicit:

```
@agent Issues assigned to avanish, open, labeled bug: is:issue is:open assignee:avanish label:bug
```

Combined filters work too — the tool supports `AND` / `OR` and nesting:

```
@agent is:issue AND assignee:meera AND (label:urgent OR comments:>5)
```

## Examples

**Triage into action:**

```
@agent Look at the crash reports in #support channel context, file them as issues in acme/core with the "bug" label, and add each to the "Triage" project
```

**PR digest:**

```
@agent List this week's merged PRs in acme/core with a one-line summary of each from the description
```

## Limitations

- The tool works on issues, pull requests, discussions, and projects — it does not browse repository source code or read files; point the agent at [knowledge](../knowledge) content for document analysis instead.
- What the agent can see and do is bounded by the connection: a personal connection sees what you see; a workspace connection sees what the workspace integration can.
- `@me` behaves differently between connection kinds — see [Connecting](#connecting) above.
