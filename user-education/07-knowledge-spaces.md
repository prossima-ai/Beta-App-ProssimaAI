# Module 07 — Knowledge: Spaces & Data

*Track: Builder. Where company knowledge lives: Spaces, folders, documents, tables, websites, and connected platforms.*

## Spaces

1. **What a Space is** — A permission-scoped container of knowledge (folders, connected data, websites) that agents can be given access to.
2. **The Global Space ("company data")** — The workspace-wide Space every member's agents can draw on.
3. **Create / rename a Space** — The Space Settings sheet for naming; restricted-ness is chosen separately.
4. **Restricted access toggle** — Switch a Space between everyone-in-workspace and only selected members/groups.
5. **Group-based membership (SCIM)** — When directory sync is on, manage Space membership by provisioned groups instead of individuals.
6. **Delete a Space** — Confirmation lists which agents use the Space before it's removed.
7. **Space categories overview** — Each Space home shows its data by category with counts: Connected Data, Folders, Websites, Tools, Triggers.
8. **Space sidebar navigation** — Tree navigation across Spaces, their categories, and per-Space tools.
9. **Search inside a Space** — Contextual search ("Search in <name>") with a results table of name, location, and last update.
10. **"Add data" menu** — One dropdown to add Connected Data, upload a Folder, or scrape a Website.

## Folders, documents & tables

11. **Folder data source** — Create a folder to hold uploaded files; rename, describe, or delete it from its header menu.
12. **Upload files (drag & drop)** — "Add Files" dropzone into any folder.
13. **Duplicate-file detection** — Uploading an existing filename asks Replace or Cancel.
14. **Create a document** — Write an inline document (title, URL, text, labels) instead of uploading a file.
15. **Create a table** — Upload a CSV as a searchable table with name and description.
16. **Documents / Tables / All filter** — Toggle what a folder listing shows.
17. **Content-node context menu** — Per item: view in provider, view associated URL, view raw content, edit, delete, add to Space, copy ID.
18. **"Add to space"** — Expose a connector folder into additional Spaces without duplicating data.
19. **Delete a document/table/data source** — Confirmations for single items and whole folders or websites.

## Websites

20. **Scrape a website** — Create a website data source from a public URL.
21. **Crawl strategy** — Choose "Only child pages of the provided URL" or "Follow all links within the domain".
22. **Crawl schedule, depth & page limit** — How often to refresh, how deep to crawl, and the maximum page count.
23. **Advanced website settings** — Custom HTTP headers for crawling and website deletion.

## Connected Data (managed connectors)

24. **Connector catalog** — The platforms this Uday deployment can sync: Notion, Google Drive, Slack, GitHub, Confluence, Microsoft/Teams, Zendesk, Intercom, Snowflake, BigQuery, Salesforce, Gong and more.
25. **"Add Connections"** — Admin entry point to connect a platform in the company-data Space.
26. **Connection owner & permissions modal** — Who owns the connection; edit provider-side permissions or delete the connection.
27. **Sync status chip** — Per-connection health: syncing, paused, failed, empty, or quota exceeded.
28. **Provider-specific configuration** — Extra setup per platform (Slack channels, Zendesk tags, GitHub code, warehouse credentials…).
29. **"Manage Data" per Space** — Choose exactly which connector folders/documents appear in a Space.
30. **Data source views** — Drill into a specific connector folder view to browse its children.
31. **Request a data source** — Non-admins ask admins to connect a new platform via the "Request" flow.
32. **Tag search** — Find and select data by tags inside data-source pickers.

## File explorer

33. **File explorer views & search** — Grid/list toggle, filename search, type filters, and sorting in any file area.
34. **Breadcrumb navigation** — Path across folders while browsing files.
35. **File preview** — In-app preview for Markdown and PDF files.
36. **Download a file** — Per-file download action.
37. **Move file to folder** — Picker dialog or drag & drop between folders.
38. **"Used by N agents" popover** — See which agents/skills rely on a tool or data source before changing it.
