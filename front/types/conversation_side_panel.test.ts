import {
  encodeFilePreviewPanelData,
  parseFilePreviewPanelData,
} from "@app/types/conversation_side_panel";
import { describe, expect, it } from "vitest";

describe("encodeFilePreviewPanelData / parseFilePreviewPanelData", () => {
  it("round-trips a sandbox file path", () => {
    const data = encodeFilePreviewPanelData({
      kind: "file_path",
      filePath: "tmp/report.xlsx",
    });

    expect(data).toBe("tmp/report.xlsx");
    expect(parseFilePreviewPanelData(data)).toEqual({
      kind: "file_path",
      filePath: "tmp/report.xlsx",
    });
  });

  it("round-trips a Dust file id", () => {
    const data = encodeFilePreviewPanelData({
      kind: "file_id",
      fileId: "fil_AbC123xYz9",
    });

    expect(data).toBe("fileId:fil_AbC123xYz9");
    expect(parseFilePreviewPanelData(data)).toEqual({
      kind: "file_id",
      fileId: "fil_AbC123xYz9",
    });
  });

  it("parses bare values as legacy file paths (existing deep links)", () => {
    expect(parseFilePreviewPanelData("project/deck.pptx")).toEqual({
      kind: "file_path",
      filePath: "project/deck.pptx",
    });
  });

  it("returns null for empty and prefix-only values", () => {
    expect(parseFilePreviewPanelData(undefined)).toBeNull();
    expect(parseFilePreviewPanelData("")).toBeNull();
    expect(parseFilePreviewPanelData("fileId:")).toBeNull();
  });
});
