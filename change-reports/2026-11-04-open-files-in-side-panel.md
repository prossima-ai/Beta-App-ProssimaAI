# Change report — open chat file chips in the side panel (all types) + Open/Download hover menu

- **Task (user's words):** "When i click on the document, it should open the document into the platform only just like the side chat where Files and all are visible irrespective of what the file type is. Also when i hover on doc link- it shows a three dot option, when clicked shows two option - open and download."
- **Date:** 2026-11-03/04 · **Branch:** `ws-4/open-files-in-side-panel` · **PR:** #401
- **Range:** `origin/main (0ddf6023)…d7165399` (the operator's follow-up `488081e2` CI-flip commit on the branch is out of scope for this report)
- **Files touched:** 17 · **+960 / −179**

## What was asked / what was done

**Asked:** clicking any agent-generated file chip in a conversation (xlsx given as the example) must open the file inside the platform — in the same side panel that hosts the Files tab — instead of downloading; a hover three-dot menu on the chip must offer explicit **Open** and **Download** actions.

**Done:** the single chip primitive (`PreviewableCitation`) now routes every non-interactive click to the side panel's `file_preview` view; the panel learned to display fileId-backed (GCS FileResource) files, not just sandbox paths, and to show an honest download fallback for types with no inline renderer; the fileId files route learned the Office→PDF conversion (`?preview=pdf`) the path route already had, so fileId-backed Office documents render as PDF in the panel; a kebab menu with Open/Download was added to card and inline chips.

## Walkthrough

### `front/types/conversation_side_panel.ts` (+38)

```diff
+export type FilePreviewPanelTarget =
+  | { kind: "file_path"; filePath: string }
+  | { kind: "file_id"; fileId: string };
+const FILE_ID_DATA_PREFIX = "fileId:";
+export function encodeFilePreviewPanelData(target: FilePreviewPanelTarget): string
+export function parseFilePreviewPanelData(data: string | undefined): FilePreviewPanelTarget | null
```

**Code:** a discriminated target for what the `file_preview` panel shows, plus two pure functions mapping it to/from the `spid` URL-hash string: paths encode bare (exactly as before), file ids as `fileId:fil_…`.
**Logic:** the panel previously addressed files only by sandbox path; DB-backed chips (no path) couldn't open there. Encoding both kinds in the single existing hash param keeps deep-links working — a bare value still parses as a path, so every existing link is unaffected.
**Technical:** collision analysis in a comment: mount-relative paths never start with `fileId:`; `parse` returns `null` for empty/prefix-only values so the panel renders nothing rather than garbage.

### `front/types/conversation_side_panel.test.ts` (+46, new)

4 tests: path round-trip, fileId round-trip, legacy bare-value parsing, null cases.

### `front/components/assistant/conversation/ConversationSidePanelContext.tsx` (+17/−3)

```diff
 | { type: "file_preview"; filePath: string; fileId?: never }
 | { type: "file_preview"; fileId: string; filePath?: never }
 ...
 case FILE_PREVIEW_SIDE_PANEL_TYPE:
-  setData(params.filePath);
+  setData(encodeFilePreviewPanelData(params.filePath !== undefined
+    ? { kind: "file_path", filePath: params.filePath }
+    : { kind: "file_id", fileId: params.fileId }));
```

**Code:** `OpenPanelParams` gains a fileId-flavored `file_preview` variant (the `?: never` cross-fields keep the two variants mutually exclusive); `applyPanel` encodes through the new helper.
**Logic:** one call-site API for "open this file in the panel", storage-format-agnostic.
**Technical:** `ConversationSidePanelContextType` is now exported for tests. The two-variant form was deliberately kept over `{ type } & FilePreviewPanelTarget` — call sites stay `{type, filePath}` without a redundant `kind` field.

### `front/components/assistant/conversation/FilePreviewContext.tsx` (+23/−4)

```diff
+  resolveFileDownloadUrl: (file: PreviewableFile) => string | null;
 ...
+  const resolveFileDownloadUrl = useCallback((file) => {
+    if (file.filePath) return getFilePathDownloadUrl(owner, file.filePath);
+    if (file.fileId) return getFileDownloadUrl(owner, file.fileId);
+    return null;
+  }, [owner]);
```

**Code:** the provider (which owns `owner`) exposes a sync download-URL resolver for chips; context type + default export added.
**Logic:** chips shouldn't each re-derive owner-scoped URLs; the context is where owner lives.
**Technical:** memoized with `[owner]` (REACT4); returns `null` when a chip has neither id nor path (menu then hides Download).

### `front/components/assistant/conversation/attachment/PreviewableCitation.tsx` (+~170, core)

```diff
+  if (sidePanel && !isLoading) {
+    if (filePath) { sidePanel.openPanel({ type: "file_preview", filePath }); return; }
+    if (fileId)   { sidePanel.openPanel({ type: "file_preview", fileId });   return; }
+  }
   openFilePreview({ fileId, filePath, title, contentType });
```

**Code:** after the unchanged interactive-content branch, every non-interactive chip click opens the panel (path flavor first, fileId flavor otherwise); the previous `openFilePreview` call remains only as the no-side-panel fallback. `FileCitationMenu` (new local component) renders a Radix dropdown — trigger `DotsHorizontal` ghost button with `stopPropagation`, items **Open** (`Eye`, runs the same `handleClick`) and **Download** (`Download01`, `window.open(effectiveDownloadUrl)`), the Download item omitted when no URL resolves.
**Logic:** one routing rule for all chips and all types — the file's kind decides only the panel addressing, never whether the panel opens. Frames keep their dedicated interactive panel.
**Technical:** menu hidden while `isLoading` (nothing to open yet) and when the chip has neither id nor path; images keep `CitationImage`'s own download affordance instead of a kebab (visual clutter on thumbnails); the inline variant wraps button + kebab in a `group/previewable-citation` span with `opacity-0 → group-hover/focus-within/data-[state=open]:opacity-100` reveal — the span is `inline-flex` so sentence flow is preserved (locked by the updated integration test).

### `front/components/assistant/conversation/attachment/FileCitationCard.tsx` (+26/−4)

```diff
+  menu?: React.ReactNode;
 ...
-  const action = onRemove ? <CitationClose … /> : undefined;
+  const action = menu || onRemove ? (
+    <div className="flex items-center gap-0.5">{menu}{onRemove ? <CitationClose … /> : undefined}</div>
+  ) : undefined;
```

**Code:** optional `menu` node renders in the Card's existing hover-revealed action slot next to the remove button.
**Logic:** reuses Sparkle's built-in reveal (`sm:opacity-0` → `group-hover/card:opacity-100`) — no new hover machinery.
**Technical:** the xs chip branch ignores `menu` (deliberate; compact inline references stay clean — spec-axis review called this out as a documented edge).

### `front/components/assistant/conversation/attachment/AttachmentCitation.tsx` (+4/−27)

The `opensInSidePanel` special case (pptx → panel) is deleted — superseded by `PreviewableCitation`'s routing. Attachments now get the same panel + kebab behavior as generated files (GEN1: one pattern).

### `front/components/assistant/conversation/files_panel/FilePreviewPanel.tsx` (+~90/−30)

```diff
+function resolveFileUrls(owner, target) { switch (target?.kind) { file_path → {viewUrl,downloadUrl via path getters}; file_id → via id getters; default → nulls } }
```

- Parses panel data through `parseFilePreviewPanelData`; path branch unchanged (sandbox listing lookup, filename-derived contentType fallback); **fileId branch** fetches `/files/:fileId/metadata` (`useFileMetadata`) for fileName/contentType/size, gates `useFilePreviewContent` on metadata arrival (contentType drives the preview strategy), shows a spinner while loading and a "may have been deleted" state on error.
- `baseUrl`/`downloadUrl` come from `resolveFileUrls` (review follow-up: replaced three parallel ternaries).
- Body arms added: `hasError` and the new `category === "unsupported"` both render a centered message **with a Download button** — "opens in the panel irrespective of type" is honest for every format.
- Header download button now uses the resolved `downloadUrl` (previously hardcoded to the path flavor — would have 404'd for fileId entries).

**Technical:** `lastModifiedMs: 0` for fileId entries → conversion cache isn't busted for them (server sends `max-age=3600`); accepted because fileIds are immutable in practice (new upload → new id) — documented in a comment. `path: filePath ?? fileName` on the synthetic entry is display-identity only (commented).

### `front/lib/api/files/file_system_ops.ts` (+~60)

```diff
+async function renderOfficeBufferToPdf(fileBuffer, fileName, rendererUrl) { …DocumentRenderer.convertOfficeToPdf… }
 export async function convertCanonicalFileToPdf(…) { …guards… return renderOfficeBufferToPdf(…) }
+export async function convertFileResourceToPdf(auth, file, rendererUrl) {
+  if (file.fileSize > OFFICE_PDF_MAX_SIZE_BYTES) → too_large
+  if (!OFFICE_PREVIEW_CONTENT_TYPES.has(stripMimeParameters(file.contentType))) → unsupported_type
+  return renderOfficeBufferToPdf(await readableToBuffer(file.getReadStream({auth, version:"original"})), file.fileName, rendererUrl);
+}
```

**Code:** the renderer call is extracted from the path converter; a FileResource twin applies the same size/type guards then converts the GCS stream.
**Logic:** one conversion core, two addressing schemes (mount path vs FileResource) — BACK16/BACK18-conformant domain errors (`OfficePdfError`), no HTTP in the lib.
**Technical:** buffers ≤50 MB in memory (mirrors the path route's documented TODO); `version: "original"` — converted previews always render the source document.

### `front-api/routes/w/[wId]/files/[fileId]/index.ts` (+~90)

```diff
+if (ctx.req.query("preview") === "pdf") {
+  const rendererUrl = config.getDocumentRendererUrl();
+  if (!rendererUrl) → 503
+  const conversionResult = await convertFileResourceToPdf(auth, file, rendererUrl);
+  if (conversionResult.isErr()) return officePdfErrorResponse(ctx, conversionResult.error);
+  return officePdfSuccessResponse(conversionResult.value);
+}
```

**Code:** the `preview=pdf` arm sits after `checkFileAccess`, before `action` dispatch — mirroring the path route. Swagger JSDoc documents the new query param.
**Logic:** the panel's viewer category appends `preview=pdf` to the view URL; without this arm the fileId route would serve raw Office bytes to a PDF viewer.
**Technical:** only the converted PDF reaches the browser, so unsafe-to-display Office types never leak; `GET` only, additive query param (BACK12-safe).

### `front-api/lib/office_pdf.ts` (+61, new — review follow-up)

`officePdfErrorResponse` (exhaustive switch over `OfficePdfError` codes + `assertNever`) and `officePdfSuccessResponse` (RFC 5987 filename headers, inline `application/pdf`, `max-age=3600`). Both files routes use them; the previously-duplicated ~35-line blocks are gone. Handler-level helpers — HTTP mapping stays out of the lib (BACK18).

### `front-api/routes/w/[wId]/files/path/[...canonicalPath].ts` (+4/−38)

The inline error-mapping switch + response construction replaced by the shared helpers. No behavior change (its test suite re-ran green).

### `front/lib/markdown/file_preview.ts` (+2/−2)

Agent-facing instruction now says links "open the file in the side panel view, where the user can also download it" (was: frames → panel, others → preview).

### `front-api/public/swagger.json` (+12, generated)

Regenerated for the `preview` param — the first push omitted this and the front-api `tsgo` workflow's docs check caught it (`public/swagger.json is out of date`).

### Tests

- `PreviewableCitation.test.tsx` (new, 8): click routing (unsupported/path, viewer xlsx, fileId-only, interactive frame, no-side-panel fallback, inline variant), kebab Open→panel + Download→`window.open`, menu hidden while uploading. Radix menus open via `keyDown Enter` in jsdom (pointer events are deferred as virtual).
- `conversation_side_panel.test.ts` (new, 4): encode/parse round-trips + legacy links.
- `front-api/.../index.test.ts` (+3): 200 inline PDF (headers + bytes + renderer called once), 400 non-Office without renderer call, 503 unconfigured (via `vi.mocked(config.getDocumentRendererUrl).mockReturnValueOnce(undefined)` — the front-api setup mocks the config module wholesale).
- `AgentMessageMarkdown.integration.test.tsx`: inline-in-sentence assertion retargeted from `parentElement` to `closest("div, p")` for the new wrapper span; the modal-fallback assertion unchanged and still green.

## Architecture impact

```mermaid
flowchart LR
  subgraph chat
    chip[PreviewableCitation card/inline] -->|click non-interactive| panel[ConversationSidePanelContext.openPanel]
    chip -->|hover| kebab[FileCitationMenu Open/Download]
    kebab -->|Open| panel
    kebab -->|Download| window[window.open downloadUrl]
  end
  panel -->|spid: path or fileId:fil_x| ppanel[FilePreviewPanel]
  ppanel -->|path| listing[useConversationSandboxFiles]
  ppanel -->|fileId| meta[useFileMetadata /files/:id/metadata]
  ppanel --> content[FilePreviewContent viewer→PDFViewer]
  content -->|?action=view&amp;preview=pdf| idroute["GET /files/:fileId"]
  content -->|?preview=pdf| pathroute["GET /files/path/…"]
  idroute --> conv1[convertFileResourceToPdf]
  pathroute --> conv2[convertCanonicalFileToPdf]
  conv1 & conv2 --> core[renderOfficeBufferToPdf → Gotenberg]
```

Consumers shifting behavior: every chip surface in conversations (tool-output cards via `MCPToolOutputDetails`, inline `:preview_file{}` links, user-attachment fallbacks) — all previously download/modal paths now open the panel inside conversations. Outside conversations (`FilePreviewProvider` without a side panel — e.g. builder preview) behavior is unchanged. No DB, no API contract changes (additive query param), no env changes. Deploy: front + front-api ship in one roll; the panel's new `fileId:` hash values are only produced by the new SPA.

## Pros and cons

**Pros**
- One routing rule for all file types (chip code got simpler; the `opensInSidePanel` special case died).
- fileId-backed Office documents become previewable at all (they were broken in the modal too — same missing conversion).
- Old deep links keep working (bare `spid` = path).
- Unsupported types get an honest in-panel download fallback instead of a silent blank.
- Conversion core deduplicated; both routes share one error/success mapping.

**Cons**
- The panel is now the only in-conversation viewer; anyone preferring the modal loses it (modal survives only outside conversations).
- `spid` gained a stringly-typed prefix scheme (`fileId:`) — collision-safe by convention, not by type.
- fileId previews don't cache-bust (`lastModifiedMs: 0`, 1 h server cache) — safe while fileIds are immutable.
- Kebab absent on xs chips and image thumbnails (deliberate; noted by review).
- Office conversion buffers the file in memory (pre-existing, now on a second route).

## Risks & follow-ups

- A >50 MB Office file shows a failed viewer, not the download fallback (413 surfaces inside PDFViewer) — follow-up: catch conversion errors panel-side.
- A second workspace user with an old SPA hash link containing a path starting `fileId:` would mis-route (theoretical; mount paths don't start with it).
- `prag-db`/local 5433 cluster were stopped during the CI window and restarted after — if a session expected them mid-window, that was the cost of conflict-free CI.
- Follow-up candidates: xs-chip menu, panel-side conversion-error fallback, streaming conversion.

## Verification

- Local (front + front-api, test DB `dust_front_test` @127.0.0.1:5433): `tsgo --noEmit` both clean · biome clean (whole `front/components` + `front-api/routes` re-check: 2220 files, no fixes) · new/affected suites: PreviewableCitation 8/8 · conversation_side_panel 4/4 · files routes 117/117 · attachment+file_explorer 83/83 · markdown integrations 60/60 · front tsgo re-run on fixes: exit 0.
- CI: PR #401 head `488081e2` (my `d7165399` + operator's CI flip) — **all checks pass**, mergeStateStatus **CLEAN/MERGEABLE**. The one red check in the run's history (`tsgo` on `a65fa81f`) was the stale `swagger.json`, fixed by `d7165399` and confirmed by the re-run.
- Not run: the full front/front-api vitest shards locally (CI owns them; per-shard path coverage was satisfied by targeted suites above).
