import { WorkspaceGroupsList } from "@app/components/groups/WorkspaceGroupsList";
import { WorkspaceMembersSection } from "@app/components/members/WorkspaceMembersSection";
import { useQueryParams } from "@app/hooks/useQueryParams";
import {
  useAuth,
  useFeatureFlags,
  useWorkspace,
} from "@app/lib/auth/AuthContext";
import { isSCIMEnabled } from "@app/lib/plans/scim";
import { useGroups } from "@app/lib/swr/groups";
import {
  usePerSeatPricing,
  useWorkspaceSeatAvailability,
  useWorkspaceVerifiedDomains,
} from "@app/lib/swr/workspaces";
import { MANAGEABLE_GROUP_KINDS } from "@app/types/groups";
import {
  Page,
  Spinner,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@uday-tt/sparkle";
import { useCallback, useState } from "react";

export function MembersPage() {
  const { featureFlags, hasFeature } = useFeatureFlags();
  const isAdminGovernanceEnabled = hasFeature("admin_governance");

  const owner = useWorkspace();
  const { subscription, user } = useAuth();
  const plan = subscription.plan;

  const { tab } = useQueryParams(["tab"]);
  const activeTab = tab.value === "groups" ? "groups" : "members";

  const [membersTotal, setMembersTotal] = useState(0);
  // Same request the Groups tab issues (same cache key); only its length is
  // used here, to label the tab.
  const { groups } = useGroups({
    owner,
    kinds: MANAGEABLE_GROUP_KINDS,
    disabled: !isAdminGovernanceEnabled,
  });
  const handleMembersTotalChange = useCallback(setMembersTotal, []);

  const { verifiedDomains, isVerifiedDomainsLoading } =
    useWorkspaceVerifiedDomains({ workspaceId: owner.sId });
  const { hasAvailableSeats, isSeatAvailabilityLoading } =
    useWorkspaceSeatAvailability({ workspaceId: owner.sId });
  const { perSeatPricing, isPerSeatPricingLoading } = usePerSeatPricing({
    workspaceId: owner.sId,
  });

  const hasVerifiedDomains = verifiedDomains.length > 0;
  const isProvisioningEnabled =
    isSCIMEnabled(plan, featureFlags) && hasVerifiedDomains;
  const isManualInvitationsEnabled =
    owner.metadata?.disableManualInvitations !== true;

  const isLoading =
    isVerifiedDomainsLoading ||
    isSeatAvailabilityLoading ||
    isPerSeatPricingLoading;

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  const membersContent = (
    <WorkspaceMembersSection
      currentUser={user}
      owner={owner}
      isProvisioningEnabled={isProvisioningEnabled}
      isManualInvitationsEnabled={isManualInvitationsEnabled}
      subscription={subscription}
      perSeatPricing={perSeatPricing}
      hasAvailableSeats={hasAvailableSeats}
      onMembersTotalChange={handleMembersTotalChange}
    />
  );

  return (
    <div className="mb-4">
      <div className="flex flex-col gap-6">
        <Page.Header
          title="People"
          description="Manage team members and their roles."
        />
        {isAdminGovernanceEnabled ? (
          <Tabs
            value={activeTab}
            onValueChange={(value) => tab.setParam(value)}
          >
            <TabsList className="mb-6">
              <TabsTrigger
                value="members"
                label="Members"
                isCounter
                counterValue={String(membersTotal)}
              />
              <TabsTrigger
                value="groups"
                label="Groups"
                isCounter
                counterValue={String(groups.length)}
              />
            </TabsList>
            <TabsContent value="members" className="flex flex-col gap-4">
              {membersContent}
            </TabsContent>
            <TabsContent value="groups" className="flex flex-col gap-4">
              <WorkspaceGroupsList owner={owner} />
            </TabsContent>
          </Tabs>
        ) : (
          membersContent
        )}
        <p className="text-xs text-muted-foreground">
          Admins manage people, billing and settings. Builders create agents;
          members use them.
        </p>
      </div>
    </div>
  );
}
