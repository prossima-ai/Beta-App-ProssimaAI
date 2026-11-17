---
title: Knowledge: spaces & data
description: Lesson 07 of the Builder track — where company knowledge lives — spaces, folders, documents, tables, websites, and connected platforms.
order: 7
---

# Knowledge: spaces & data

*Track: Builder. Where company knowledge lives: Spaces, folders, documents, tables, websites, and connected platforms.*

## Spaces

A **Space** is a permission-scoped container of knowledge — folders, connected data, websites — that agents can be given access to. Every workspace has a **Global Space** ("company data") that all members' agents can draw on. **Create or rename** a Space from its settings sheet, flip the **restricted access toggle** between everyone-in-workspace and selected members or groups, and delete safely — the confirmation lists which agents use it first.

Each Space home shows its data **by category with counts** (Connected Data, Folders, Websites, Tools, Triggers); the **sidebar tree** navigates them, **search inside a Space** finds content by name, and the **"Add data" menu** is the one dropdown for adding connections, folders, or websites.

Learn more: [Spaces](../admin/spaces) · [Knowledge](../knowledge)

## Folders, documents & tables

A **folder** holds uploaded files (drag & drop onto the "Add Files" dropzone; duplicate names ask Replace or Cancel). Prefer writing? **Create a document** inline with title, URL, text, and labels. **Upload a CSV as a table** with a name and description, and it becomes searchable — agents can query it with SQL-like questions. Filter listings by **Documents / Tables / All**, use the per-item **context menu** (view in provider, view raw content, edit, delete, add to Space, copy ID), and **"Add to space"** to expose a connector folder in more Spaces without duplicating data.

Learn more: [Table queries](../agents/knowledge/table-queries)

## Websites

**Scrape a website** into a data source from a public URL. Choose the **crawl strategy** — only child pages of the URL, or follow all links within the domain — then set the **schedule, depth, and page limit** for refreshes. **Advanced settings** add custom HTTP headers for crawling.

## Connected Data (managed connectors)

The **connector catalog** is the platforms your deployment can sync: Notion, Google Drive, Slack, GitHub, Confluence, Microsoft/Teams, Zendesk, Intercom, Snowflake, BigQuery, Salesforce, and more. Admins **Add Connections** in the company-data Space; each connection shows an **owner & permissions modal** and a **sync status chip** (syncing, paused, failed, empty, quota exceeded), with **provider-specific configuration** where needed (Slack channels, GitHub code, warehouse credentials…).

Per Space, **"Manage Data"** picks exactly which connector folders appear; **data source views** drill into a folder's children; non-admins can **request a data source**; and **tag search** finds data by tag inside pickers.

Learn more: [Connections](../knowledge/connections) · [Connecting tools](../tools/connecting-tools)

## File explorer

Every file area has **grid/list views, search, type filters, and sorting**, with **breadcrumbs** for the path. Preview **Markdown and PDF** in-app, **download** files, **move** them by picker or drag & drop — and before changing anything, the **"Used by N agents" popover** shows who depends on it.

Learn more: [Knowledge](../knowledge) · [Files](../tools/files)

:::tip Try it
Upload a CSV as a table in a Space, then ask an agent with that Space attached to answer a question only the table knows.
:::
