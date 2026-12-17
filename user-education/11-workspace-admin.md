# Module 11 — Workspace Administration

*Track: Admin. People, roles, security, governance, branding, model access, and experimental features.*

## People: members & invitations

1. **People page (Members | Groups)** — The admin hub to "Manage team members and their roles".
2. **Invite members by email** — Paste multiple emails, pick roles, and send; blocked with guidance when seats or payment block it.
3. **Members vs Invitations view** — Toggle between current members and pending invitations, with live search.
4. **Roles (admin / manager / builder / member)** — Each role's powers explained in the dropdown; builders appear as plain "member" under governance.
5. **Change member role** — Promote or demote from each member's row.
6. **Revoke member access** — Remove a member (they can still return via a new invite).
7. **IdP-managed members ("Provisioned")** — Members whose role comes from directory-sync groups — roles locked in Uday.
8. **Manage pending invitations** — Resend, revoke, or update the role of an outstanding invite.

## Groups

9. **Create / edit a group** — Name a group and pick members from a table; reuse it across permissions.
10. **Manual vs Provisioned groups** — "Manual" groups are edited here; "Provisioned" ones sync read-only from your identity provider.
11. **Groups for Space access** — Restrict Spaces by group instead of person-by-person (Module 07).

## Workspace settings

12. **Workspace Settings page** — Classic home for name, preferences, capabilities, and integrations (content merges into Governance when that's on).
13. **Default agent picker** — Choose which agent (default: @Uday) is pre-selected in new conversations.
14. **Capabilities toggles** — Workspace switches for sharing, voice, email agents, private URLs, analytics, audit logs, publishing limits and more.
15. **Messaging bots (Slack / Teams / Discord)** — Enable the Uday bot per messaging platform.
16. **Branding (logo & icon)** — Upload a company logo (shown on shared frames) and a square icon for whitelabeling.

## Governance

17. **Governance page** — Group-based control hub for Agents, Skills, Frames, Billing and security capabilities.
18. **Capability rows (Everyone / Groups / Admins only)** — Who can create/publish agents & skills, invite people, share by link, or access billing/security.
19. **Pods policies & Features section** — Admin-only rules for open Pods, Pod knowledge, and feature switches (voice, email agents, extension tools…).
20. **Audit logs toggle** — Turn on workspace activity auditing (feeds the IT & Security portal).

## Identity & security (IT & Security)

21. **Identity and Provisioning page** — "Verify your domain, manage team members and their permissions" in one panel.
22. **Domain verification** — Add and verify your company domain to unlock SSO, auto-join, and MCP connections.
23. **Single Sign-On (SSO)** — Activate, configure, or deactivate SSO login for the workspace.
24. **Auto-join by domain** — Anyone with a verified-domain email can join automatically.
25. **Directory sync (SCIM)** — Provision users and groups automatically from your identity provider.
26. **Audit Logs portal** — View activity logs and configure SIEM export (via the connected audit provider).

## Model providers

27. **Model Providers page** — "Choose which AI providers and models are available to your workspace" with per-provider toggles.
28. **BYOK keys** — On bring-your-own-key plans, enter and manage provider API keys.
29. **Regional models only** — Restrict the workspace to region-hosted models (compliance).
30. **Default embedding model** — Select the model used to index your knowledge.
31. **Model access tiers** — Tier-based model access managed on the Usage page (Module 12).

## Labs

32. **Exploratory features page (Labs)** — Beta feature catalog with per-feature Manage/Request access; features may change or disappear.
33. **Meeting transcripts (labs)** — Connect Gong or Drive to process meeting transcripts into minutes via a chosen agent.

## Developers' admin pages (see also Modules 08 & 10)

34. **API Keys** — Create workspace API keys with role, Spaces, and a monthly spending cap; shown once, editable, revocable.
35. **Programmatic usage & credits** — Available-credit bars, usage cost graph with filters and CSV export.
36. **Developer Secrets** — Secrets referenced by apps and MCP servers as `env.secrets.NAME`.
37. **App Credentials (providers)** — API keys used by custom Uday Apps.
38. **Self-Improving Skills settings** — Enable analysis, batch mode, and set per-skill/global cost caps (Module 06).
