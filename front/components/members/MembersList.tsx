import {
  isFullUserType,
  type SearchMemberWithWorkspaceType,
} from "@app/components/members/MemberSelectionTable";
import {
  displayRole,
  normalizeDisplayRole,
  ROLES_DATA,
} from "@app/components/members/Roles";
import type { SearchMembersAdminResponseBody } from "@app/lib/api/workspace";
import { useFeatureFlags } from "@app/lib/auth/AuthContext";
import { timeAgoFrom } from "@app/lib/utils";
import assert from "@app/lib/utils/assert";
import type { MembershipOriginType } from "@app/types/memberships";
import type { RoleType, UserType } from "@app/types/user";
import type { CellContext, PaginationState } from "@tanstack/react-table";
import {
  Avatar,
  Chip,
  cn,
  DataTable,
  IconButton,
  LoadingBlock,
  XClose,
} from "@uday-tt/sparkle";
import capitalize from "lodash/capitalize";
// biome-ignore lint/correctness/noUnusedImports: ignored using `--suppress`
import React, { useMemo } from "react";
import type { KeyedMutator } from "swr";

type RowData = {
  icon: string;
  name: string;
  userId: string;
  email: string;
  role: RoleType;
  status: "Active" | "Unregistered";
  groups: string[];
  isCurrentUser: boolean;
  // Epoch ms of the member's last login. `null` when the member never signed
  // in; `undefined` when the row is a light user that carries no login info.
  lastLoginAt: number | null | undefined;
  onClick: () => void;
  onRemoveMemberClick?: () => void;
  origin?: MembershipOriginType;
};

type Info = CellContext<RowData, string>;

/**
 * `columns` is the long-standing layout (name with avatar, email in its own
 * column). `stacked` is the People page layout from the approved design: email
 * under the name, a quiet role chip and the last-login column.
 */
export type MembersListLayout = "columns" | "stacked";

function RoleCell({ role, stacked }: { role: RoleType; stacked: boolean }) {
  const { hasFeature } = useFeatureFlags();
  // `builder` is deprecated under admin governance: display it as a regular
  // member.
  const displayedRole = normalizeDisplayRole(
    role,
    hasFeature("admin_governance")
  );

  if (stacked) {
    // Admins get the accent tint; every other role reads as a neutral tag.
    return (
      <DataTable.CellContent>
        <span
          className={cn(
            "inline-flex h-[22px] items-center whitespace-nowrap rounded-md px-2 text-xs font-medium",
            displayedRole === "admin"
              ? "bg-highlight-50 text-highlight"
              : "border border-border bg-muted-background text-muted-foreground"
          )}
        >
          {capitalize(displayRole(displayedRole))}
        </span>
      </DataTable.CellContent>
    );
  }

  return (
    <DataTable.CellContent>
      <Chip
        label={capitalize(displayRole(displayedRole))}
        color={
          displayedRole !== "none"
            ? ROLES_DATA[displayedRole]["color"]
            : undefined
        }
      />
    </DataTable.CellContent>
  );
}

// "Last login" rather than the design's "Last active": the value is the
// member's most recent sign-in, which is the only signal the page has.
function LastLoginCell({ lastLoginAt }: { lastLoginAt: number | null }) {
  return (
    <DataTable.CellContent>
      <span className="text-[13px] text-muted-foreground">
        {lastLoginAt === null
          ? "Never"
          : `${timeAgoFrom(lastLoginAt, { useLongFormat: true })} ago`}
      </span>
    </DataTable.CellContent>
  );
}

function getTableRows({
  allUsers,
  onClick,
  onRemoveMemberClick,
  currentUserId,
}: {
  allUsers: SearchMemberWithWorkspaceType[];
  onClick: (user: SearchMemberWithWorkspaceType) => void;
  onRemoveMemberClick?: (user: SearchMemberWithWorkspaceType) => void;
  currentUserId: string;
}): RowData[] {
  return allUsers.map((user) => {
    const fullUser = isFullUserType(user);
    return {
      icon: user.image ?? "",
      name: user.fullName,
      userId: user.sId,
      email: user.email ?? "",
      role: user.workspace.role ?? "none",
      status: fullUser && user.lastLoginAt === null ? "Unregistered" : "Active",
      groups: user.workspace.groups ?? [],
      isCurrentUser: user.sId === currentUserId,
      lastLoginAt: fullUser ? user.lastLoginAt : undefined,
      onClick: () => onClick(user),
      onRemoveMemberClick: () => onRemoveMemberClick?.(user),
      origin: fullUser ? user.origin : undefined,
    };
  });
}

type MembersData = {
  members: SearchMemberWithWorkspaceType[];
  totalMembersCount: number;
  isLoading: boolean;
  mutateRegardlessOfQueryParams:
    | KeyedMutator<SearchMembersAdminResponseBody>
    | (() => void);
};

const getMemberColumns = (layout: MembersListLayout) => [
  {
    id: "name" as const,
    header: "Name",
    cell: (info: Info) =>
      layout === "stacked" ? (
        <DataTable.CellContent>
          <div className="flex min-w-0 items-center gap-3">
            <Avatar
              visual={info.row.original.icon}
              name={info.row.original.name}
              size="xs"
              isRounded
              className="h-8 w-8"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm font-semibold leading-[1.3] text-foreground">
                <span className="truncate">{info.row.original.name}</span>
                {info.row.original.isCurrentUser && (
                  <span className="text-xs font-normal text-muted-foreground">
                    (you)
                  </span>
                )}
              </div>
              {info.row.original.email && (
                <div className="truncate text-[12.5px] text-muted-foreground">
                  {info.row.original.email}
                </div>
              )}
            </div>
          </div>
        </DataTable.CellContent>
      ) : (
        <DataTable.CellContent avatarUrl={info.row.original.icon} roundedAvatar>
          {info.row.original.name}
          {info.row.original.isCurrentUser && (
            <span className="ml-3 text-muted-foreground">(you)</span>
          )}
        </DataTable.CellContent>
      ),
    enableSorting: false,
  },
  {
    id: "email" as const,
    accessorKey: "email",
    header: "Email",
    cell: (info: Info) => (
      <DataTable.CellContent>{info.row.original.email}</DataTable.CellContent>
    ),
  },
  {
    id: "role" as const,
    header: "Role",
    accessorFn: (row: RowData) => row.role,
    cell: (info: Info) => (
      <RoleCell role={info.row.original.role} stacked={layout === "stacked"} />
    ),
    meta: {
      className: layout === "stacked" ? "w-40" : "w-32",
    },
  },
  {
    id: "lastLogin" as const,
    header: "Last login",
    accessorFn: (row: RowData) => row.lastLoginAt ?? null,
    cell: (info: Info) =>
      info.row.original.lastLoginAt === undefined ? (
        <DataTable.CellContent />
      ) : (
        <LastLoginCell lastLoginAt={info.row.original.lastLoginAt} />
      ),
    meta: {
      className: "w-44",
    },
  },
  {
    id: "remove" as const,
    header: "",
    cell: (info: Info) => (
      <DataTable.CellContent>
        {info.row.original.isCurrentUser ||
        info.row.original.origin === "provisioned" ? (
          <></>
        ) : (
          <IconButton
            icon={XClose}
            onClick={info.row.original.onRemoveMemberClick}
          />
        )}
      </DataTable.CellContent>
    ),
    meta: {
      className: "w-12",
    },
  },
  {
    id: "status" as const,
    header: "Status",
    cell: (info: Info) => {
      return (
        <DataTable.CellContent>
          {info.row.original.status +
            (info.row.original.origin
              ? ` (${capitalize(info.row.original.origin)})`
              : "")}
        </DataTable.CellContent>
      );
    },
  },
  {
    id: "groups" as const,
    header: "Groups",
    cell: (info: Info) => (
      <DataTable.CellContent className="max-w-40 truncate capitalize">
        {info.row.original.groups.join(", ")}
      </DataTable.CellContent>
    ),
  },
];

interface MembersListProps {
  currentUser: UserType | null;
  membersData: MembersData;
  onRowClick: (user: SearchMemberWithWorkspaceType) => void;
  onRemoveMemberClick?: (user: SearchMemberWithWorkspaceType) => void;
  showColumns: (
    | "name"
    | "email"
    | "role"
    | "remove"
    | "status"
    | "groups"
    | "lastLogin"
  )[];
  pagination?: PaginationState;
  setPagination?: (pagination: PaginationState) => void;
  layout?: MembersListLayout;
}

export function MembersList({
  currentUser,
  membersData,
  onRowClick,
  onRemoveMemberClick,
  showColumns,
  pagination,
  setPagination,
  layout = "columns",
}: MembersListProps) {
  assert(
    !showColumns.includes("remove") || onRemoveMemberClick,
    "onRemoveMemberClick is required if remove column is shown"
  );

  const { members, totalMembersCount, isLoading } = membersData;

  const columns = useMemo(
    () => getMemberColumns(layout).filter((c) => showColumns.includes(c.id)),
    [layout, showColumns]
  );

  const rows = useMemo(() => {
    const filteredMembers = members.filter((m) => m.workspace.role !== "none");
    return getTableRows({
      allUsers: filteredMembers,
      onClick: onRowClick,
      onRemoveMemberClick,
      currentUserId: currentUser?.sId ?? "current-user-not-loaded",
    });
  }, [members, onRowClick, onRemoveMemberClick, currentUser?.sId]);

  return (
    <>
      {isLoading ? (
        <div className="flex w-full flex-col space-y-2">
          <LoadingBlock className="h-8 w-full rounded-xl" />
          <LoadingBlock className="h-8 w-full rounded-xl" />
          <LoadingBlock className="h-8 w-full rounded-xl" />
        </div>
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          pagination={pagination}
          setPagination={setPagination}
          totalRowCount={totalMembersCount}
        />
      )}
    </>
  );
}
