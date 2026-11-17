---
title: Google Sheets
description: Create spreadsheets and read, write, format, and append cell data — fully write-capable, with no setup beyond a Google consent.
order: 4
---

# Google Sheets

The Google Sheets tool works directly on spreadsheets: find them by name, read cell ranges, create new spreadsheets, write and append data, format cells, and manage tabs. It is fully read-and-write — the agent can build a spreadsheet from scratch out of conversation data, not just look at one.

## How it works

The agent addresses data the way you do: spreadsheets by ID (found via name search), data by `Sheet1!A1:D10` ranges. Values can be written raw or interpreted (`USER_ENTERED`) so formulas, dates, and numbers behave as if typed by hand. Formatting — bold headers, background colors, alignment — is applied per range.

## Connecting

Connecting Google Sheets is just a Google consent screen: sign in with Google and approve access to your spreadsheets. That's the whole setup.

- **No Google Cloud project, API keys, or service accounts of your own** — Uday's managed Google integration handles all of it.
- The connection asks for permission to see and manage your spreadsheets, plus the file metadata needed to find them by name.
- Personal and workspace flavors work as described in [Connecting tools](connecting-tools): connect your own Sheets, or have an admin connect a shared one for the workspace.

If a Google Sheets action runs before connecting, the conversation pauses with a connect card — connect, and the agent picks up where it stopped.

## Actions

| Action | What it does | Approval |
|---|---|---|
| `list_spreadsheets` | Find spreadsheets by name across your Drive and shared drives. | None |
| `get_spreadsheet` | Get a spreadsheet's metadata: sheets, IDs, sizes. | None |
| `get_worksheet` | Read cell values from an A1 range (formatted values, raw values, or formulas). | None |
| `create_spreadsheet` | Create a new spreadsheet, optionally with named tabs. | Low |
| `update_cells` | Write values into a range. | Low |
| `append_data` | Append rows after existing data. | Low |
| `clear_range` | Clear the values in a range. | Low |
| `add_worksheet` | Add a tab to a spreadsheet. | Low |
| `delete_worksheet` | Delete a tab. | Low |
| `rename_worksheet` | Rename a tab. | Low |
| `move_worksheet` | Reorder tabs. | Low |
| `copy_sheet` | Copy a tab from one spreadsheet into another. | Low |
| `format_cells` | Bold/italic, font size, background color, alignment for a range. | Low |

Approval levels are explained in [Tools](.) — all writes ask (with an **Always allow** option), so a spreadsheet never changes silently.

:::note Drive or Sheets?
The [Google Drive](google-drive) tool can also read and edit spreadsheets it finds in Drive. The Sheets tool is the specialist: named-tab operations, formatting, range clears, and appends live here. Agents typically use Drive to locate files and this tool for the spreadsheet work itself.
:::

## Examples

**Build an analysis sheet from conversation data** (a real product pattern):

```
@agent Create a spreadsheet "IREPS Comparative Analysis" — one tab per tender with columns for value, EMD, due date, and eligibility, filled from the details in this conversation
```

The agent creates the spreadsheet, writes headers, fills rows, bolds the header row — and the result links straight into the conversation.

**Append-as-you-go ledger:**

```
@agent Every time you find a new tender, append one row to the "Tender Tracker" sheet: number, title, due date, EMD
```

Pairs naturally with a [scheduled](../automation/schedules) sweep: every run appends only what's new.

**Read and compute:**

```
@agent Read the "Tender Tracker" sheet and tell me which due dates fall in the next 7 days
```

## Limitations

- The agent works on spreadsheets the connected account can access — nothing more.
- Very large reads come back paginated by range; the agent loops over blocks.
- Formatting covers text style, color, and alignment — charts, data validation, and conditional formatting are not exposed as first-class actions.
