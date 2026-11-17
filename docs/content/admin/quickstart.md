---
title: Admin quickstart
description: Seven steps from a fresh Uday workspace to a team using a company agent — roles, connections, spaces, agents, invites, and billing.
order: 1
---

# Admin quickstart

This walkthrough takes a new workspace from empty to useful: one data source connected, one agent published, and your team invited. Plan for about thirty minutes.

## 1. Sign in and confirm your Admin role

Sign in at your workspace URL with the email address your invite was sent to. Uday emails you a one-time code; there is no password to set. See [Sign-in & SSO](sso) for the details.

Then confirm your role:

1. Go to **Admin > People**.
2. Find your own row and check that the role reads **Admin**.

If you don't see the **Admin** tab at all, you are not an Admin yet — ask whoever created the workspace to change your role.

## 2. Tour the admin panel

Admin controls live in two places. Spend two minutes clicking through both.

| Go to | What it is for |
|---|---|
| **Admin > People** | Invite members, change roles, revoke access. |
| **Admin > Identity & Provisioning** | Domain verification. See [Sign-in & SSO](sso). |
| **Admin > Workspace Settings** | Workspace name and workspace-wide options. |
| **Admin > Model Providers** | Which model providers agents may use. |
| **Admin > Analytics** | Usage and adoption across the workspace. |
| **Admin > Subscription** | Your plan, access codes, and prepaid packs. See [Billing](billing). |
| **Admin > API Keys** | Keys for programmatic access. See [API keys](api-keys). |
| **Spaces > Administration > Connections** | Workspace data sources. See [Connection management](connections). |
| **Spaces > Administration > Tools** | Tools available to agents. See [Tools & connections](../tools). |
| **Spaces > Administration > Triggers** | Workspace-level triggers. |
| **Manage agents** (in the conversation sidebar) | Every agent in the workspace. See [Managing agents](agents-management). |

## 3. Make your first connection

Agents are only as useful as what they can read. Connect Google Drive first — it is the quickest way to give them real company knowledge.

1. Go to **Spaces > Administration > Connections**.
2. Click **Add Connections** and choose **Google Drive**.
3. Sign in to the Google account that owns the content and approve the read-only access request.
4. Select the folders you want Uday to sync.

The full walkthrough, including what the consent screen asks for, is in [Google Drive connection](connections/google-drive).

## 4. Put the synced data in a space

This is the step people miss. Connecting a source **syncs** it into the workspace; it does not make it visible to anyone.

:::caution Synced is not shared
Data from a new connection is not visible to members or their agents until you add it to a space. Until then it sits in **Administration**, where only admins can see it.
:::

To share it:

1. Open the space that should hold the data — **Company Data** for everyone, or a restricted space for a smaller group.
2. Add the connection's folders to that space.

Choose deliberately: anything in **Company Data** is readable by every member. See [Spaces](spaces) for how open and restricted spaces differ.

## 5. Publish your first company agent

Build one agent that answers a question your team asks every week.

1. Follow [Create your first agent](../agents/create-your-first-agent).
2. Attach the data you just shared as the agent's knowledge — see [Giving agents knowledge](../agents/knowledge).
3. Publish it so the rest of the workspace can use it.

Keep the first agent narrow. A focused agent with good instructions beats a general one — see [Writing effective instructions](../agents/writing-effective-instructions).

## 6. Invite your team

1. Go to **Admin > People**.
2. Click **Invite members**.
3. Enter one or more email addresses and choose a role for the batch.

Invitees get an email and sign in with a one-time code. Start most people as **Member**; promote the few who will build shared agents to **Builder**. See [Roles, groups & permissions](governance).

If your company wants single sign-on enforced for its domain, that is arranged with Prossima rather than in the app — see [Sign-in & SSO](sso).

## 7. What to set up next

| Next step | Why it matters |
|---|---|
| [Roles, groups & permissions](governance) | Decide who can attach tools and who can only use agents. |
| [Billing, packs & the wallet](billing) | Buy a pack before your team's usage outgrows the trial. |
| [Spaces](spaces) | Create restricted spaces before you connect anything sensitive. |
| [API keys](api-keys) | Needed only if you call Uday from other systems. |
| [Schedules](../automation/schedules) | Automations run on their own and spend credits — set them up with the wallet in mind. |

:::tip Stuck?
Ask **@help** in any conversation. It answers from these docs and links you to the page it used.
:::
