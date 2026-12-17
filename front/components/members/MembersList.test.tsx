// @vitest-environment jsdom

import type { SearchMemberWithWorkspaceType } from "@app/components/members/MemberSelectionTable";
import { MembersList } from "@app/components/members/MembersList";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

function memberFixture(
  overrides: Partial<SearchMemberWithWorkspaceType> = {}
): SearchMemberWithWorkspaceType {
  return {
    sId: "usr-1",
    username: "ravi",
    fullName: "Ravi Verma",
    email: "ravi@avadhrail.in",
    image: null,
    lastLoginAt: 1700000000000,
    workspace: { role: "admin", groups: [] },
    id: 1,
    ...overrides,
  } as unknown as SearchMemberWithWorkspaceType;
}

function renderMembersList({
  layout,
  members,
}: {
  layout: "columns" | "stacked";
  members: SearchMemberWithWorkspaceType[];
}) {
  return render(
    <MembersList
      currentUser={null}
      membersData={{
        members,
        totalMembersCount: members.length,
        isLoading: false,
        mutateRegardlessOfQueryParams: () => {},
      }}
      onRowClick={() => {}}
      layout={layout}
      showColumns={
        layout === "stacked"
          ? ["name", "role", "lastLogin"]
          : ["name", "email", "role"]
      }
    />
  );
}

describe("MembersList layouts", () => {
  it("stacked (People page) renders the Last login column and folds the email under the name", () => {
    renderMembersList({
      layout: "stacked",
      members: [memberFixture()],
    });

    expect(screen.getByText("Last login")).toBeInTheDocument();
    // The email lives inside the name cell (no separate Email column).
    expect(screen.queryByText("Email")).not.toBeInTheDocument();
    expect(screen.getByText("ravi@avadhrail.in")).toBeInTheDocument();
    // The role reads as the deck's chip.
    expect(screen.getByText("Admin")).toBeInTheDocument();
    // A member who has signed in gets a relative time.
    expect(screen.getByText(/ago$/)).toBeInTheDocument();
  });

  it("stacked shows 'Never' for a member who never signed in", () => {
    renderMembersList({
      layout: "stacked",
      members: [memberFixture({ lastLoginAt: null })],
    });

    expect(screen.getByText("Never")).toBeInTheDocument();
  });

  it("columns (default) keeps the legacy shape: Email column, no Last login", () => {
    // The SkillEditors / AgentEditors tabs rely on this default.
    renderMembersList({
      layout: "columns",
      members: [memberFixture()],
    });

    expect(screen.getByText("Email")).toBeInTheDocument();
    expect(screen.queryByText("Last login")).not.toBeInTheDocument();
    // The email renders in its own column, not under the name.
    expect(screen.getByText("ravi@avadhrail.in")).toBeInTheDocument();
  });

  it("columns does not render the lastLogin column even when the row carries a login time", () => {
    renderMembersList({
      layout: "columns",
      members: [memberFixture({ lastLoginAt: 1700000000000 })],
    });

    expect(screen.queryByText(/ago$/)).not.toBeInTheDocument();
  });
});
