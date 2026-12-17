export const SIDE_PANEL_HASH_PARAM = "spid";
export const SIDE_PANEL_TYPE_HASH_PARAM = "spt";
export const FULL_SCREEN_HASH_PARAM = "fullScreen";

export const AGENT_ACTIONS_SIDE_PANEL_TYPE = "actions";
export const INTERACTIVE_CONTENT_SIDE_PANEL_TYPE = "interactive_content";
export const FILE_PREVIEW_SIDE_PANEL_TYPE = "file_preview";
export const FILES_SIDE_PANEL_TYPE = "files";
export const PLAN_SIDE_PANEL_TYPE = "plan";
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const SIDE_PANEL_TYPES = [
  AGENT_ACTIONS_SIDE_PANEL_TYPE,
  INTERACTIVE_CONTENT_SIDE_PANEL_TYPE,
  FILE_PREVIEW_SIDE_PANEL_TYPE,
  FILES_SIDE_PANEL_TYPE,
  PLAN_SIDE_PANEL_TYPE,
] as const;

export type ConversationSidePanelType =
  | (typeof SIDE_PANEL_TYPES)[number]
  | undefined;

/**
 * Identifies the file shown in the `file_preview` side panel: either a sandbox
 * file path or a Dust file id (GCS-backed FileResource). Encoded into the
 * SIDE_PANEL_HASH_PARAM hash param (see encode/parse helpers below).
 */
export type FilePreviewPanelTarget =
  | { kind: "file_path"; filePath: string }
  | { kind: "file_id"; fileId: string };

// Sandbox file paths are mount-relative (e.g. `tmp/report.xlsx`) and never
// contain a colon in their first segment, while Dust file ids look like
// `fil_XXXXXXXXXX`. The `fileId:` prefix therefore cannot collide with a
// real path-encoded value.
const FILE_ID_DATA_PREFIX = "fileId:";

export function encodeFilePreviewPanelData(
  target: FilePreviewPanelTarget
): string {
  return target.kind === "file_path"
    ? target.filePath
    : `${FILE_ID_DATA_PREFIX}${target.fileId}`;
}

export function parseFilePreviewPanelData(
  data: string | undefined
): FilePreviewPanelTarget | null {
  if (!data) {
    return null;
  }

  if (data.startsWith(FILE_ID_DATA_PREFIX)) {
    const fileId = data.slice(FILE_ID_DATA_PREFIX.length);
    return fileId ? { kind: "file_id", fileId } : null;
  }

  return { kind: "file_path", filePath: data };
}
