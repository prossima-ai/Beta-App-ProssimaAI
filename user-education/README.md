# Uday User Education Curriculum

Every feature of the Uday web app that a user needs to be taught, organized into modules.
Each item is a **feature title** with a **one-line description** — the raw material for building
lessons, in-app tours, help articles, or onboarding sessions.

## How the curriculum is organized

Three learning tracks, twelve modules:

| Track | Modules | Who it is for |
|---|---|---|
| **Everyone** | 01–04 | Any workspace member using Uday daily |
| **Builder** | 05–10 | Members who create agents, skills, knowledge, and automations |
| **Admin** | 11–12 | Workspace admins managing people, security, and billing |

## Module index

| # | Module | What it covers |
|---|---|---|
| 01 | [Getting Started](01-getting-started.md) | Login, invites, onboarding, free plan activation, navigation basics |
| 02 | [Chat & Conversations](02-chat-conversations.md) | Talking to agents: composing, mentions, files, retries, sharing, generated content |
| 03 | [Pods](03-pods.md) | Shared project spaces: conversations, tasks, files, settings |
| 04 | [Personal Settings](04-personal-settings.md) | Profile, theme, notifications, personal usage & connected tools |
| 05 | [Agents](05-agents.md) | Creating, configuring, testing, publishing, and managing agents |
| 06 | [Skills](06-skills.md) | Reusable instruction packages, importing, self-improving skills |
| 07 | [Knowledge: Spaces & Data](07-knowledge-spaces.md) | Spaces, folders, documents, tables, websites, connected data, file explorer |
| 08 | [Tools & Integrations](08-tools-integrations.md) | Adding tools (MCP), connecting accounts, tool approvals |
| 09 | [Automation](09-automation.md) | Scheduled runs, webhook triggers, wake-ups |
| 10 | [The Computer](10-computer.md) | The agent's code-execution sandbox and its guardrails |
| 11 | [Workspace Administration](11-workspace-admin.md) | Members, groups, roles, governance, SSO/SCIM, branding, model providers, labs |
| 12 | [Billing, Usage & Analytics](12-billing-usage-analytics.md) | Plans, ₹ prepaid packs, credit pool, seats, spend limits, analytics |

## Uday vocabulary cheat-sheet

Teach these words first — the whole product is built on them.

| Term | One-line meaning |
|---|---|
| **Uday** | The platform itself; every workspace runs on it at uday.prossimatech.com |
| **@Uday** | The default built-in general-purpose agent every conversation starts with |
| **Agent** | An AI assistant with its own instructions, model, tools, and knowledge |
| **Conversation** | A chat thread with one or more agents; can be personal or live in a Pod |
| **Pod** | A shared project space where a team's conversations, tasks, and files live together |
| **Space** | A container for knowledge (folders, connected data, websites) with its own access rules |
| **Global Space** | The company-wide space whose data every member's agents can use |
| **Skill** | A reusable package of instructions, files, and tools that agents can be given |
| **Tool** | A capability an agent can call (Gmail, web search, spreadsheets…) to act or retrieve data |
| **Knowledge** | Data sources attached to an agent so it can answer from your content |
| **Trigger** | An event that automatically starts an agent run — a schedule or an incoming webhook |
| **Wake-up** | A scheduled future moment when an agent resumes a conversation on its own |
| **Computer** | The agent's sandboxed computer where it runs code and creates files |
| **Frame** | Interactive generated content (tables, charts, dashboards) shown beside the chat |
| **Credits** | The usage currency; messages and tool runs consume credits |
| **Seat** | A paid per-member subscription slot (Free, Pro, or Max) |
| **Spending cap** | A per-member or per-key monthly credit limit an admin can set |

## Notes for course builders

- Every title uses the exact wording the Uday UI shows, so lessons match what users see on screen.
- Modules are self-contained; a lesson can pull a single section (e.g. "Composing messages") without the rest.
- Some features are gated by plan, feature flag, or admin policy — noted inline where it matters.
- Support contact shown inside the product: ashish@prossimatech.com.
