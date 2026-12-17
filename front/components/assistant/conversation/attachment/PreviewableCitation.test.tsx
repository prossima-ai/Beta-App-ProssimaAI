import type { ConversationSidePanelContextType } from "@app/components/assistant/conversation/ConversationSidePanelContext";
import { ConversationSidePanelContext } from "@app/components/assistant/conversation/ConversationSidePanelContext";
import { FilePreviewContext } from "@app/components/assistant/conversation/FilePreviewContext";
import { frameContentType } from "@app/types/files";
import { fireEvent, render, screen } from "@testing-library/react";
import type React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PreviewableCitation } from "./PreviewableCitation";

const octetStreamContentType = "application/octet-stream";
const spreadsheetContentType =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

function makeSidePanelValue({
  openPanel,
}: {
  openPanel: ConversationSidePanelContextType["openPanel"];
}): ConversationSidePanelContextType {
  return {
    currentPanel: undefined,
    openPanel,
    togglePanel: vi.fn(),
    closePanel: vi.fn(),
    onPanelClosed: vi.fn(),
    setPanelRef: vi.fn(),
    panelRef: { current: null },
    setVirtuosoMsg: vi.fn(),
    virtuosoMsg: null,
    data: undefined,
  };
}

interface RenderOptions {
  withSidePanel?: boolean;
}

function renderCitation(
  props: React.ComponentProps<typeof PreviewableCitation>,
  { withSidePanel = true }: RenderOptions = {}
) {
  const openPanel = vi.fn();
  const openFilePreview = vi.fn();
  const resolveFileDownloadUrl = vi
    .fn()
    .mockReturnValue("https://api.test/download");

  const citation = <PreviewableCitation {...props} />;

  render(
    <FilePreviewContext.Provider
      value={{
        openFilePreview,
        resolveFileDownloadUrl,
        resolveFileIdFromPath: vi.fn().mockResolvedValue(null),
      }}
    >
      {withSidePanel ? (
        <ConversationSidePanelContext.Provider
          value={makeSidePanelValue({ openPanel })}
        >
          {citation}
        </ConversationSidePanelContext.Provider>
      ) : (
        citation
      )}
    </FilePreviewContext.Provider>
  );

  return { openPanel, openFilePreview, resolveFileDownloadUrl };
}

describe("PreviewableCitation", () => {
  let windowOpenSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    windowOpenSpy = vi.spyOn(window, "open").mockImplementation(() => null);
  });

  afterEach(() => {
    windowOpenSpy.mockRestore();
  });

  describe("click routing", () => {
    it("opens non-previewable file types in the side panel instead of downloading", () => {
      const { openPanel, openFilePreview } = renderCitation({
        contentType: octetStreamContentType,
        filePath: "tmp/archive.zip",
        title: "archive.zip",
      });

      fireEvent.click(screen.getByText("archive.zip"));

      expect(openPanel).toHaveBeenCalledWith({
        type: "file_preview",
        filePath: "tmp/archive.zip",
      });
      expect(openFilePreview).not.toHaveBeenCalled();
      expect(windowOpenSpy).not.toHaveBeenCalled();
    });

    it("opens spreadsheet (viewer) files in the side panel", () => {
      const { openPanel, openFilePreview } = renderCitation({
        contentType: spreadsheetContentType,
        filePath: "tmp/report.xlsx",
        title: "report.xlsx",
      });

      fireEvent.click(screen.getByText("report.xlsx"));

      expect(openPanel).toHaveBeenCalledWith({
        type: "file_preview",
        filePath: "tmp/report.xlsx",
      });
      expect(openFilePreview).not.toHaveBeenCalled();
    });

    it("opens fileId-backed files in the side panel", () => {
      const { openPanel, openFilePreview } = renderCitation({
        contentType: spreadsheetContentType,
        fileId: "fil_AbC123xYz9",
        title: "report.xlsx",
      });

      fireEvent.click(screen.getByText("report.xlsx"));

      expect(openPanel).toHaveBeenCalledWith({
        type: "file_preview",
        fileId: "fil_AbC123xYz9",
      });
      expect(openFilePreview).not.toHaveBeenCalled();
    });

    it("keeps interactive content opening as interactive content", () => {
      const { openPanel } = renderCitation({
        contentType: frameContentType,
        fileId: "fil_AbC123xYz9",
        title: "dashboard",
      });

      fireEvent.click(screen.getByText("dashboard"));

      expect(openPanel).toHaveBeenCalledWith({
        type: "interactive_content",
        fileId: "fil_AbC123xYz9",
      });
    });

    it("falls back to the preview dialog outside conversations", () => {
      const { openPanel, openFilePreview } = renderCitation(
        {
          contentType: spreadsheetContentType,
          filePath: "tmp/report.xlsx",
          title: "report.xlsx",
        },
        { withSidePanel: false }
      );

      fireEvent.click(screen.getByText("report.xlsx"));

      expect(openPanel).not.toHaveBeenCalled();
      expect(openFilePreview).toHaveBeenCalledWith({
        fileId: undefined,
        filePath: "tmp/report.xlsx",
        title: "report.xlsx",
        contentType: spreadsheetContentType,
      });
    });

    it("routes inline variant clicks to the side panel too", () => {
      const { openPanel } = renderCitation({
        contentType: spreadsheetContentType,
        filePath: "tmp/report.xlsx",
        title: "report.xlsx",
        variant: "inline",
      });

      fireEvent.click(screen.getByText("report.xlsx"));

      expect(openPanel).toHaveBeenCalledWith({
        type: "file_preview",
        filePath: "tmp/report.xlsx",
      });
    });
  });

  describe("kebab menu", () => {
    it("shows a menu with Open and Download actions", async () => {
      const { openPanel } = renderCitation({
        contentType: spreadsheetContentType,
        filePath: "tmp/report.xlsx",
        title: "report.xlsx",
      });

      const menuTrigger = screen.getByRole("button", { name: "File actions" });
      // Radix defers opening on synthetic pointer events (virtual pointer
      // detection); open via the keyboard path instead.
      fireEvent.keyDown(menuTrigger, { key: "Enter" });

      fireEvent.click(await screen.findByText("Open"));
      expect(openPanel).toHaveBeenCalledWith({
        type: "file_preview",
        filePath: "tmp/report.xlsx",
      });

      fireEvent.keyDown(menuTrigger, { key: "Enter" });
      fireEvent.click(await screen.findByText("Download"));
      expect(windowOpenSpy).toHaveBeenCalledWith(
        "https://api.test/download",
        "_blank"
      );
    });

    it("hides the menu while the file is uploading", () => {
      renderCitation({
        contentType: spreadsheetContentType,
        filePath: "tmp/report.xlsx",
        title: "report.xlsx",
        isLoading: true,
      });

      expect(screen.queryByRole("button", { name: "File actions" })).toBeNull();
    });
  });
});
