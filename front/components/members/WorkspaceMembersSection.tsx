import type { WorkspaceLimit } from "@app/components/app/ReachedLimitPopup";
import { ReachedLimitPopup } from "@app/components/app/ReachedLimitPopup";
import { InvitationsList } from "@app/components/members/InvitationsList";
import { InviteEmailButtonWithModal } from "@app/components/members/InviteEmailButtonWithModal";
import {
  isFullUserType,
  type SearchMemberWithWorkspaceType,
} from "@app/components/members/MemberSelectionTable";
import { MembersList } from "@app/components/members/MembersList";
import { CountedSegmentedControl } from "@app/components/sparkle/CountedSegmentedControl";
import { ChangeMemberModal } from "@app/components/workspace/ChangeMemberModal";
import { isFreePlan, isUpgraded } from "@app/lib/plans/plan_codes";
import {
  useSearchMembers,
  useWorkspaceInvitations,
} from "@app/lib/swr/memberships";
import type {
  SubscriptionPerSeatPricing,
  SubscriptionType,
} from "@app/types/plan";
import type {
  UserType,
  UserTypeWithWorkspace,
  WorkspaceType,
} from "@app/types/user";
import { isAdmin } from "@app/types/user";
import type { PaginationState } from "@tanstack/react-table";
import { SearchInput } from "@uday-tt/sparkle";
import { useCallback, useEffect, useMemo, useState } from "react";

const DEFAULT_PAGE_SIZE = 25;

interface WorkspaceMembersSectionProps {
  currentUser: UserType | null;
  isProvisioningEnabled: boolean;
  isManualInvitationsEnabled: boolean;
  owner: WorkspaceType;
  subscription: SubscriptionType;
  perSeatPricing: SubscriptionPerSeatPricing | null;
  hasAvailableSeats: boolean;
  // Reports the member count behind the list so the page can label its tab.
  onMembersTotalChange?: (total: number) => void;
}

export function WorkspaceMembersSection({
  currentUser,
  isProvisioningEnabled,
  isManualInvitationsEnabled,
  owner,
  subscription,
  perSeatPricing,
  hasAvailableSeats,
  onMembersTotalChange,
}: WorkspaceMembersSectionProps) {
  const [view, setView] = useState<"members" | "invitations">("members");
  const [searchTerm, setSearchTerm] = useState("");
  const [inviteBlockedPopupReason, setInviteBlockedPopupReason] =
    useState<WorkspaceLimit | null>(null);
  const [membersTotal, setMembersTotal] = useState(0);

  // Same request the Invitations view issues (same cache key, so it is
  // fetched once); here it only feeds the count on the view switch.
  const { invitations } = useWorkspaceInvitations(owner, {
    includeExpired: true,
  });
  const pendingInvitationsCount = useMemo(
    () => invitations.filter((i) => i.status === "pending").length,
    [invitations]
  );

  const handleMembersTotalChange = useCallback(
    (total: number) => {
      setMembersTotal(total);
      onMembersTotalChange?.(total);
    },
    [onMembersTotalChange]
  );

  const plan = subscription.plan;

  const onInviteClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      if (!isUpgraded(plan)) {
        setInviteBlockedPopupReason("cant_invite_free_plan");
        event.preventDefault();
      } else if (subscription.paymentFailingSince) {
        setInviteBlockedPopupReason("cant_invite_payment_failure");
        event.preventDefault();
      } else if (!hasAvailableSeats) {
        setInviteBlockedPopupReason("cant_invite_no_seats_available");
        event.preventDefault();
      }
    },
    [plan, subscription.paymentFailingSince, hasAvailableSeats]
  );

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <SearchInput
          placeholder={
            isProvisioningEnabled ? "Search" : "Search members (email)"
          }
          value={searchTerm}
          name="search"
          onChange={setSearchTerm}
          className="w-full sm:w-[280px]"
        />
        {isManualInvitationsEnabled && (
          <MembersViewSwitch
            view={view}
            onChange={setView}
            membersCount={membersTotal}
            invitationsCount={pendingInvitationsCount}
          />
        )}
        {isManualInvitationsEnabled && (
          <div className="ml-auto">
            <InviteEmailButtonWithModal
              owner={owner}
              prefillText=""
              perSeatPricing={perSeatPricing}
              onInviteClick={onInviteClick}
              isFreePlan={isFreePlan(plan.code)}
            />
          </div>
        )}
      </div>

      {view === "members" && (
        <WorkspaceMembersList
          currentUser={currentUser}
          owner={owner}
          searchTerm={searchTerm}
          isProvisioningEnabled={isProvisioningEnabled}
          onMembersTotalChange={handleMembersTotalChange}
        />
      )}
      {view === "invitations" && isManualInvitationsEnabled && (
        <InvitationsList owner={owner} searchText={searchTerm} />
      )}

      {inviteBlockedPopupReason && (
        <ReachedLimitPopup
          isAdmin={isAdmin(owner)}
          isOpened={!!inviteBlockedPopupReason}
          onClose={() => setInviteBlockedPopupReason(null)}
          subscription={subscription}
          owner={owner}
          code={inviteBlockedPopupReason}
        />
      )}
    </>
  );
}

interface WorkspaceMembersListProps {
  currentUser: UserType | null;
  owner: WorkspaceType;
  searchTerm: string;
  isProvisioningEnabled: boolean;
  onMembersTotalChange?: (total: number) => void;
}

function WorkspaceMembersList({
  currentUser,
  owner,
  searchTerm,
  isProvisioningEnabled,
  onMembersTotalChange,
}: WorkspaceMembersListProps) {
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: DEFAULT_PAGE_SIZE,
  });
  const [prevSearchTerm, setPrevSearchTerm] = useState(searchTerm);

  const [selectedMember, setSelectedMember] =
    useState<UserTypeWithWorkspace | null>(null);

  const membersData = useSearchMembers<UserTypeWithWorkspace>({
    workspaceId: owner.sId,
    searchTerm,
    pageIndex: pagination.pageIndex,
    pageSize: DEFAULT_PAGE_SIZE,
    groupKind: isProvisioningEnabled ? "provisioned" : undefined,
  });

  if (searchTerm !== prevSearchTerm) {
    setPrevSearchTerm(searchTerm);
    setPagination({ pageIndex: 0, pageSize: DEFAULT_PAGE_SIZE });
  }

  // Report the result count upward for the view switch and the page tab.
  // Only the unfiltered total is reported: with a search active
  // `totalMembersCount` is the number of hits, and the counter must keep
  // describing the workspace, not the current query.
  const { totalMembersCount } = membersData;
  useEffect(() => {
    if (!searchTerm) {
      onMembersTotalChange?.(totalMembersCount);
    }
  }, [searchTerm, totalMembersCount, onMembersTotalChange]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: ignored using `--suppress`
  const resetSelectedMember = useCallback(() => {
    setSelectedMember(null);
  }, [setSelectedMember]);

  const handleRowClick = useCallback((user: SearchMemberWithWorkspaceType) => {
    // This page is admin-only so members are always full UserTypeWithWorkspace.
    if (isFullUserType(user)) {
      setSelectedMember(user);
    }
  }, []);

  return (
    <>
      <MembersList
        currentUser={currentUser}
        membersData={membersData}
        onRowClick={handleRowClick}
        layout="stacked"
        showColumns={
          isProvisioningEnabled
            ? ["name", "role", "lastLogin", "status", "groups"]
            : ["name", "role", "lastLogin"]
        }
        pagination={pagination}
        setPagination={setPagination}
      />
      <ChangeMemberModal
        onClose={resetSelectedMember}
        member={selectedMember}
        mutateMembers={membersData.mutateRegardlessOfQueryParams}
        workspace={owner}
      />
    </>
  );
}

// Members / Invitations view switch — the design's counted segmented control.
// Same two actions as the button switch it replaces.
function MembersViewSwitch({
  view,
  onChange,
  membersCount,
  invitationsCount,
}: {
  view: "members" | "invitations";
  onChange: (view: "members" | "invitations") => void;
  membersCount: number;
  invitationsCount: number;
}) {
  return (
    <CountedSegmentedControl
      ariaLabel="People views"
      value={view}
      onChange={onChange}
      items={[
        { value: "members", label: "Members", count: membersCount },
        {
          value: "invitations",
          label: "Invitations",
          count: invitationsCount,
        },
      ]}
    />
  );
}
