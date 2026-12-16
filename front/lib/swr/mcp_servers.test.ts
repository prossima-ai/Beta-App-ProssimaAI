import {
  mcpViewsListCacheKeyFilter,
  mcpViewsListCacheKeyPrefix,
} from "@app/lib/swr/mcp_servers";
import { LightWorkspaceFactory } from "@app/tests/utils/LightWorkspaceFactory";
import { describe, expect, it } from "vitest";

const owner = LightWorkspaceFactory.build({ sId: "w_test_ws" });

describe("mcpViewsListCacheKeyPrefix", () => {
  it("builds the cross-space views listing prefix", () => {
    expect(mcpViewsListCacheKeyPrefix(owner)).toBe(
      "/api/w/w_test_ws/mcp/views"
    );
  });
});

describe("mcpViewsListCacheKeyFilter", () => {
  it("matches the full and JIT views listing keys", () => {
    const filter = mcpViewsListCacheKeyFilter(owner);

    expect(
      filter(
        "/api/w/w_test_ws/mcp/views?spaceIds=sp_1,sp_2&availabilities=manual,auto"
      )
    ).toBe(true);
    expect(filter("/api/w/w_test_ws/mcp/views/jit?spaceIds=sp_1")).toBe(true);
  });

  it("rejects other workspaces' keys", () => {
    const otherWorkspaceFilter = mcpViewsListCacheKeyFilter(
      LightWorkspaceFactory.build({ sId: "w_other_ws" })
    );

    expect(
      otherWorkspaceFilter("/api/w/w_other_ws/mcp/views?spaceIds=sp_1")
    ).toBe(true);
    expect(
      otherWorkspaceFilter("/api/w/w_test_ws/mcp/views?spaceIds=sp_1")
    ).toBe(false);
  });

  it("rejects unrelated MCP keys of the same workspace", () => {
    const filter = mcpViewsListCacheKeyFilter(owner);

    expect(filter("/api/w/w_test_ws/mcp")).toBe(false);
    expect(filter("/api/w/w_test_ws/mcp/available")).toBe(false);
    expect(
      filter("/api/w/w_test_ws/spaces/sp_1/mcp_views?availability=all")
    ).toBe(false);
    expect(filter("/api/w/w_test_ws/mcp/views-lookalike")).toBe(false);
    expect(filter(123)).toBe(false);
    expect(filter(null)).toBe(false);
  });
});
