# Module 08 — Tools & Integrations

*Track: Builder. Tools are MCP capabilities agents call to act or fetch data — adding them, connecting them, and controlling approvals.*

## Concepts

1. **What a tool is** — "Tools that allow agents to retrieve data and take actions", attached to agents, skills, or single messages.
2. **Ambient tools (always on)** — Capabilities every agent already has: Search, Web Search & Browse, Create Images, Create Files, Run Agent, Agent Memory, Query Tables, Extract Data, Include Data, Wake-ups, Speech.
3. **Personal vs shared connections** — "How do you want to connect?" — each member logs in with their own credentials, or everyone shares one account.

## Adding tools

4. **"Add tools" dialog** — Searchable grid of every addable tool with icon, name, and description.
5. **Add tools to a Space** — Space-level picker (builders only) of tools not yet in that Space.
6. **Request a tool** — Non-builders request a tool; the request emails the tool's last editor.
7. **Add any remote MCP Server** — Connect any MCP server by URL with a sync step — Uday becomes a universal client.
8. **Curated remote catalog** — One-click cards for popular hosted tools: Stripe, Linear, Asana, Supabase, Datadog, Notion, GitHub (GitLab), Miro, Power BI, NetSuite, Amplitude, Canva and more.
9. **Remote authentication** — Bearer tokens or custom name/value headers for remote MCP servers.
10. **OAuth scope customization** — Review and trim the OAuth scopes a tool will request before connecting.
11. **Multiple instances & custom names** — Some tools can be added several times (e.g. two Jira accounts), each with its own name.
12. **Provider setup instructions** — Guided setup for providers needing prep (NetSuite, Power BI, Snowflake).
13. **Snowflake keypair credentials** — Dedicated form for account/role/warehouse and private key.

## Popular internal tools in this deployment

14. **Gmail** — Read, send, draft, label, and fetch attachments from Gmail.
15. **Google Calendar** — List events, create/update/delete events, check availability.
16. **Google Sheets** — Read, update, append, format cells; create spreadsheets.
17. **Google Drive** — Browse and retrieve Drive files into conversations.
18. **Slack (personal and Bot)** — Search and post in Slack, as yourself or as the workspace bot.
19. **GitHub** — Search code, manage issues, PRs, and discussions.
20. **Web Session (Preview)** — The logged-in browser tool for gated websites (this deployment is configured for IREPS: start login, submit captcha/OTP, fetch pages).
21. **Business suites** — Salesforce, HubSpot, Zendesk, Freshservice, ServiceNow, Jira, Monday, Confluence, Notion and more in the catalog.
22. **Data warehouses** — Snowflake, Databricks, BigQuery connections for querying company data.

## Managing tools

23. **Tool details sheet (Info / Sharing)** — Edit a tool's name/description, manage where it's available, or remove it.
24. **Tool sharing per Space** — "Available to all workspace members" toggle, or enable the tool only in selected Spaces.
25. **Per-tool approval settings** — Set each tool's stakes: High (explicit approval), Medium (confirmations), Low (confirmations can be disabled), Never ask.
26. **Admin tool management** — Admins see and manage every tool workspace-wide from the system Space's Tools tab.
27. **Personal tools connection** — Members connect personal tools from their settings or on first use (Module 04).
