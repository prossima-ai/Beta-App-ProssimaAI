import { useConversationSidePanelContext } from "@app/components/assistant/conversation/ConversationSidePanelContext";
import { ConversationSidePanelHeader } from "@app/components/assistant/conversation/ConversationSidePanelHeader";
import { CenteredState } from "@app/components/assistant/conversation/interactive_content/CenteredState";
import {
  FilePreviewContent,
  useFilePreviewContent,
} from "@app/components/file_explorer/FilePreviewContent";
import type { FileEntry } from "@app/components/file_explorer/types";
import { useConversationSandboxFiles } from "@app/hooks/conversations/useConversationSandboxFiles";
import { getFileTypeIcon } from "@app/lib/file_icon_utils";
import {
  getFileDownloadUrl,
  getFilePathDownloadUrl,
  getFilePathViewUrl,
  getFileViewUrl,
  useFileMetadata,
} from "@app/lib/swr/files";
import type { FileSystemFileEntry } from "@app/types/api/file_system/types";
import type { ConversationWithoutContentType } from "@app/types/assistant/conversation";
import { parseFilePreviewPanelData } from "@app/types/conversation_side_panel";
import { contentTypeFromFileName } from "@app/types/files";
import type { LightWorkspaceType } from "@app/types/user";
import { Button, Download01, Icon, Spinner } from "@uday-tt/sparkle";
import type { ReactNode } from "react";

interface FilePreviewPanelProps {
  conversation: ConversationWithoutContentType;
  owner: LightWorkspaceType;
}

/** View + download URLs for the panel's preview target (null when none). */
function resolveFileUrls(
  owner: LightWorkspaceType,
  target: ReturnType<typeof parseFilePreviewPanelData>
): { viewUrl: string | null; downloadUrl: string | null } {
  switch (target?.kind) {
    case "file_path":
      return {
        viewUrl: getFilePathViewUrl(owner, target.filePath),
        downloadUrl: getFilePathDownloadUrl(owner, target.filePath),
      };

    case "file_id":
      return {
        viewUrl: getFileViewUrl(owner, target.fileId),
        downloadUrl: getFileDownloadUrl(owner, target.fileId),
      };

    default:
      return { viewUrl: null, downloadUrl: null };
  }
}

export function FilePreviewPanel({
  conversation,
  owner,
}: FilePreviewPanelProps) {
  const { data, closePanel } = useConversationSidePanelContext();

  // The panel shows either a sandbox file path or a Dust file id (GCS-backed
  // FileResource); see encode/parseFilePreviewPanelData for the encoding.
  const target = parseFilePreviewPanelData(data);
  const filePath = target?.kind === "file_path" ? target.filePath : null;
  const fileId = target?.kind === "file_id" ? target.fileId : null;
  const { viewUrl: baseUrl, downloadUrl } = resolveFileUrls(owner, target);

  // The conversion preview is cached (Cache-Control: max-age) per URL; the
  // path arm busts it with the listing's lastModifiedMs (fileId-backed files
  // are immutable in practice — a new upload gets a new file id). SWR
  // revalidates this list on mount and window focus, so the preview refreshes
  // after the file is touched (and the reload button forces an immediate
  // revalidation).
  // TODO: use E2B events of "files are updated", when they are merged
  const { sandboxFiles } = useConversationSandboxFiles({
    conversationId: conversation.sId,
    owner,
    options: { disabled: !filePath },
  });

  // fileId-based entries have no sandbox listing: metadata carries the real
  // file name, content type and size.
  const { fileMetadata, isFileMetadataLoading, isFileMetadataError } =
    useFileMetadata({
      fileId,
      owner,
    });

  const fileName = filePath
    ? (filePath.split("/").pop() ?? filePath)
    : (fileMetadata?.fileName ?? fileId ?? "");

  // Reuse the file-explorer entry when the sandbox listing has loaded so we get
  // the real content type, fileId, and version. Before it loads (or for files
  // missing from the listing) fall back to a minimal entry derived from the
  // file name — Office documents have no in-browser renderer, so the content
  // type is needed to pick the right preview strategy and icon.
  const sandboxFile = filePath
    ? sandboxFiles.find(
        (f): f is FileSystemFileEntry => !f.isDirectory && f.path === filePath
      )
    : undefined;
  const contentType =
    sandboxFile?.contentType ??
    fileMetadata?.contentType ??
    contentTypeFromFileName(fileName) ??
    "";

  const entry: FileEntry | null =
    !target || !baseUrl
      ? null
      : sandboxFile
        ? { ...sandboxFile, kind: "file" }
        : {
            kind: "file",
            isDirectory: false,
            fileName,
            // fileId-backed entries have no sandbox path; the field only
            // serves as the entry's display identity here.
            path: filePath ?? fileName,
            contentType,
            fileId,
            thumbnailUrl: null,
            sizeBytes: fileMetadata?.fileSize ?? 0,
            lastModifiedMs: 0,
          };

  const {
    category,
    truncatedContent,
    processedContent,
    hasError,
    isContentLoading,
  } = useFilePreviewContent({
    entry,
    fileUrl: baseUrl,
    // For fileId-based entries, wait for the metadata: the content type drives
    // the preview strategy and is unknown until it loads.
    enabled: !!target && (!fileId || !!fileMetadata),
  });

  if (!target || !entry || !baseUrl) {
    return null;
  }

  const FileIcon = getFileTypeIcon(contentType, fileName);

  const downloadButton = downloadUrl ? (
    <Button
      variant="outline"
      size="sm"
      icon={Download01}
      label="Download"
      href={downloadUrl}
      target="_blank"
      rel="noopener noreferrer"
    />
  ) : null;

  let body: ReactNode;
  if (fileId && isFileMetadataLoading) {
    body = (
      <CenteredState>
        <Spinner />
      </CenteredState>
    );
  } else if (fileId && (isFileMetadataError || !fileMetadata)) {
    body = (
      <CenteredState>
        <p className="text-sm text-muted-foreground">
          Unable to load this file. It may have been deleted.
        </p>
      </CenteredState>
    );
  } else if (hasError) {
    body = (
      <CenteredState>
        <div className="flex flex-col items-center gap-3">
          <p className="text-sm text-muted-foreground">
            Unable to preview this file. You can download it instead.
          </p>
          {downloadButton}
        </div>
      </CenteredState>
    );
  } else if (category === "unsupported") {
    body = (
      <CenteredState>
        <div className="flex flex-col items-center gap-3">
          <p className="text-sm text-muted-foreground">
            This file type can't be previewed here. You can download it instead.
          </p>
          {downloadButton}
        </div>
      </CenteredState>
    );
  } else {
    body = (
      <FilePreviewContent
        category={category}
        entry={entry}
        fileContent={truncatedContent}
        fileUrl={baseUrl}
        isContentLoading={isContentLoading}
        isFullWidth
        markdownContent={processedContent?.text}
        markdownViewMode="preview"
        owner={owner}
        processedContent={processedContent}
      />
    );
  }

  return (
    <div className="flex h-panel min-h-0 flex-col">
      <ConversationSidePanelHeader onClose={closePanel}>
        <div className="flex min-w-0 items-center gap-1.5">
          <Icon visual={FileIcon} size="sm" className="shrink-0" />
          <span className="line-clamp-1 text-sm font-medium">{fileName}</span>
        </div>
        <div className="ml-2 flex items-center gap-1">
          {downloadUrl && (
            <Button
              variant="ghost"
              size="sm"
              icon={Download01}
              tooltip="Download"
              href={downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
            />
          )}
        </div>
      </ConversationSidePanelHeader>
      <div className="min-h-0 flex-1 overflow-y-auto bg-muted-background p-4">
        {body}
      </div>
    </div>
  );
}
