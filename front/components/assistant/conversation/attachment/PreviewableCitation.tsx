import type {
  FileCitationCardIcon,
  FileCitationCardSize,
} from "@app/components/assistant/conversation/attachment/FileCitationCard";
import { FileCitationCard } from "@app/components/assistant/conversation/attachment/FileCitationCard";
import { ConversationSidePanelContext } from "@app/components/assistant/conversation/ConversationSidePanelContext";
import { useFilePreviewContext } from "@app/components/assistant/conversation/FilePreviewContext";
import { useSendNotification } from "@app/hooks/useNotification";
import { getFileTypeIcon } from "@app/lib/file_icon_utils";
import {
  isInteractiveContentType,
  isSupportedImageContentType,
} from "@app/types/files";
import { normalizeError } from "@app/types/shared/utils/error_utils";
import {
  Button,
  Citation,
  CitationImage,
  DotsHorizontal,
  Download01,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Eye,
  Hoverable,
  Icon,
  Tooltip,
} from "@uday-tt/sparkle";
import type React from "react";
import { useContext } from "react";

interface PreviewableCitationProps {
  containerClassName?: string;
  contentType: string;
  description?: React.ReactNode;
  downloadUrl?: string;
  fileId?: string | null;
  filePath?: string;
  // Icon for non-image citations, auto-computed from contentType and title if omitted.
  icon?: FileCitationCardIcon;
  isLoading?: boolean;
  loadingLabel?: string;
  onRemove?: () => void;
  size?: FileCitationCardSize;
  // Thumbnail shown inside CitationImage, required for image citations.
  thumbnailUrl?: string;
  title: string;
  tooltipLabel?: React.ReactNode;
  variant?: "card" | "inline";
}

interface FileCitationMenuProps {
  onOpen: () => void;
  onDownload: (() => void) | null;
  // Classes for the trigger (e.g. hover-reveal when rendered outside the
  // CardActions slot, which handles reveal on its own).
  triggerClassName?: string;
}

/**
 * Kebab menu for file citations: Open (side panel preview) + Download.
 * Rendered in the card's action slot or next to inline links.
 */
function FileCitationMenu({
  onOpen,
  onDownload,
  triggerClassName,
}: FileCitationMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="xs"
          icon={DotsHorizontal}
          aria-label="File actions"
          className={triggerClassName}
          onClick={(e: React.MouseEvent) => e.stopPropagation()}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          label="Open"
          icon={Eye}
          onClick={(e: React.MouseEvent) => {
            e.stopPropagation();
            onOpen();
          }}
        />
        {onDownload && (
          <DropdownMenuItem
            label="Download"
            icon={Download01}
            onClick={(e: React.MouseEvent) => {
              e.stopPropagation();
              onDownload();
            }}
          />
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function PreviewableCitation({
  containerClassName,
  contentType,
  description,
  downloadUrl,
  fileId,
  filePath,
  icon,
  isLoading,
  loadingLabel,
  onRemove,
  size = "md",
  thumbnailUrl,
  title,
  tooltipLabel,
  variant = "card",
}: PreviewableCitationProps) {
  const { openFilePreview, resolveFileDownloadUrl, resolveFileIdFromPath } =
    useFilePreviewContext();
  const sendNotification = useSendNotification();
  const sidePanel = useContext(ConversationSidePanelContext);

  const handleClick = async () => {
    if (isInteractiveContentType(contentType) && sidePanel) {
      try {
        const resolvedFileId =
          fileId ?? (filePath ? await resolveFileIdFromPath(filePath) : null);

        if (!resolvedFileId) {
          throw new Error("No linked file was found for this Frame.");
        }

        sidePanel.openPanel({
          type: "interactive_content",
          fileId: resolvedFileId,
        });
      } catch (error) {
        sendNotification({
          type: "error",
          title: "Failed to open Frame",
          description: normalizeError(error).message,
        });
      }
      return;
    }

    // Every other file opens in the side panel, whatever its type: chips
    // reference either a sandbox path or a Dust file id. Outside conversations
    // (no side panel), fall back to the preview dialog / download.
    if (sidePanel && !isLoading) {
      if (filePath) {
        sidePanel.openPanel({ type: "file_preview", filePath });
        return;
      }
      if (fileId) {
        sidePanel.openPanel({ type: "file_preview", fileId });
        return;
      }
    }

    openFilePreview({ fileId, filePath, title, contentType });
  };

  const effectiveDownloadUrl =
    downloadUrl ??
    resolveFileDownloadUrl({ fileId, filePath, title, contentType });

  const handleDownload = () => {
    if (effectiveDownloadUrl) {
      window.open(effectiveDownloadUrl, "_blank");
    }
  };

  // The menu only makes sense once the file exists (not while uploading) and
  // when the citation carries something to open.
  const canShowMenu = !isLoading && !!(filePath || fileId);
  const menuOnOpen = () => void handleClick();
  const menuOnDownload = effectiveDownloadUrl ? handleDownload : null;

  if (variant === "inline") {
    const FileIcon = getFileTypeIcon(contentType, title);
    const inlineTooltipLabel =
      tooltipLabel ??
      (description ? (
        <div className="flex flex-col gap-0.5">
          <div>{title}</div>
          <div className="text-sm text-muted-foreground">{description}</div>
        </div>
      ) : (
        title
      ));

    return (
      <span className="group/previewable-citation inline-flex max-w-full items-center gap-0.5 align-baseline">
        <Tooltip
          tooltipTriggerAsChild
          trigger={
            <Hoverable variant="highlight" asChild>
              <button
                type="button"
                onClick={handleClick}
                className="inline-flex max-w-full items-baseline gap-1 align-baseline"
              >
                <Icon
                  visual={FileIcon}
                  size="xs"
                  className="shrink-0 self-center"
                />
                <span className="truncate">{title}</span>
              </button>
            </Hoverable>
          }
          label={inlineTooltipLabel}
        />
        {canShowMenu && (
          <span className="self-center">
            <FileCitationMenu
              onOpen={menuOnOpen}
              onDownload={menuOnDownload}
              triggerClassName="opacity-0 transition-opacity group-hover/previewable-citation:opacity-100 group-focus-within/previewable-citation:opacity-100 data-[state=open]:opacity-100"
            />
          </span>
        )}
      </span>
    );
  }

  if (isSupportedImageContentType(contentType) && thumbnailUrl) {
    return (
      <Tooltip
        trigger={
          <Citation
            isLoading={isLoading}
            compact={size !== "md"}
            containerClassName={containerClassName ?? "h-full min-h-24"}
          >
            <CitationImage
              imgSrc={thumbnailUrl ?? ""}
              downloadUrl={downloadUrl}
              title={title}
              isLoading={isLoading}
              onClose={onRemove}
              onClick={handleClick}
            />
          </Citation>
        }
        label={tooltipLabel ?? title}
      />
    );
  }

  const FileIcon = getFileTypeIcon(contentType, title);
  return (
    <FileCitationCard
      icon={icon ?? FileIcon}
      title={title}
      description={description}
      size={size}
      isLoading={isLoading}
      loadingLabel={loadingLabel}
      onClick={handleClick}
      onRemove={onRemove}
      menu={
        canShowMenu ? (
          <FileCitationMenu onOpen={menuOnOpen} onDownload={menuOnDownload} />
        ) : undefined
      }
      tooltipLabel={tooltipLabel ?? title}
    />
  );
}
