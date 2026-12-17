import { PodHeaderActions } from "@app/components/pod/PodHeaderActions";
import { PodPageContent } from "@app/components/pod/PodPageContent";
import { useActivePodId } from "@app/hooks/useActivePodId";
import { useScopedPodUiPreferences } from "@app/hooks/useScopedUIPreferences";
import {
  DEFAULT_POD_UI_PREFERENCES,
  type PodTab,
  usePodTabs,
} from "@app/hooks/useSpaceProjectTabs";
import { useAuth, useWorkspace } from "@app/lib/auth/AuthContext";
import { getSpaceIcon } from "@app/lib/spaces";
import { useSpaceInfo } from "@app/lib/swr/spaces";
import { useIsMobile } from "@app/lib/swr/useIsMobile";
import {
  Button,
  CheckCircle,
  Folder,
  Icon,
  MessageChatSquare,
  Settings01,
  Spinner,
  Tabs,
  TabsList,
  TabsTrigger,
  UserPlus01,
} from "@uday-tt/sparkle";
import { useState } from "react";

export function PodPage() {
  const owner = useWorkspace();
  const { user } = useAuth();
  const podId = useActivePodId();
  const [isInvitePanelOpen, setIsInvitePanelOpen] = useState(false);

  const {
    spaceInfo: podInfo,
    isSpaceInfoLoading: isPodsInfoLoading,
    isSpaceInfoError: podInfoError,
    mutateSpaceInfo: mutatePodInfo,
  } = useSpaceInfo({
    workspaceId: owner.sId,
    spaceId: podId,
    includeAllMembers: true,
  });

  const { value: podUiPreferences, setValue: setPodUiPreferences } =
    useScopedPodUiPreferences({
      scope: "podUi",
      resourceId: podId,
      defaultValue: DEFAULT_POD_UI_PREFERENCES,
    });

  const compactPodTabs = useIsMobile();

  const { currentTab, handleTabChange } = usePodTabs({
    podId,
    podUiPreferences,
    setPodUiPreferences,
  });

  if (isPodsInfoLoading) {
    return (
      <div className="flex h-full w-full items-center justify-center mt-8">
        <Spinner />
      </div>
    );
  }

  if (podInfoError || !podInfo) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <div className="text-center">
          <h2 className="text-lg font-semibold">Pod not found</h2>
          <p className="text-muted-foreground">
            The Pod you&apos;re looking for doesn&apos;t exist or you don&apos;t
            have access to it.
          </p>
        </div>
      </div>
    );
  }

  const podIcon = getSpaceIcon(podInfo);
  const showPodActions =
    podInfo.kind === "project" && (podInfo.isMember || !podInfo.isRestricted);

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col overflow-hidden">
      {showPodActions && (
        <div className="flex shrink-0 flex-wrap items-start justify-between gap-4 border-b border-separator px-6 pb-3 pt-4">
          <div className="flex min-w-0 items-start gap-3.5">
            <div className="flex h-[46px] w-[46px] flex-none items-center justify-center rounded-[14px] bg-highlight-50 text-highlight">
              <Icon visual={podIcon} size="md" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-[22px] font-semibold tracking-[-0.02em] text-foreground">
                {podInfo.name}
              </h1>
              <div className="mt-0.5 truncate text-[13px] text-muted-foreground">
                {podInfo.description ? `${podInfo.description} · ` : ""}
                Project pod · {podInfo.members.length}{" "}
                {podInfo.members.length === 1 ? "member" : "members"}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <Button
              variant="outline"
              icon={UserPlus01}
              label="Invite"
              onClick={() => setIsInvitePanelOpen(true)}
            />
            <PodHeaderActions
              isMember={podInfo.isMember}
              isRestricted={podInfo.isRestricted}
              members={podInfo.members}
              owner={owner}
              podId={podInfo.sId}
              podName={podInfo.name}
              user={user}
            />
          </div>
        </div>
      )}
      <Tabs
        value={currentTab}
        onValueChange={(value) => handleTabChange(value as PodTab)}
        className="flex min-h-0 flex-1 flex-col overflow-hidden pt-2"
      >
        <div className="flex shrink-0 items-start justify-between border-b border-separator pl-14 pr-6 lg:px-6">
          <TabsList border={false}>
            <TabsTrigger
              value="conversations"
              label={compactPodTabs ? undefined : "Conversations"}
              tooltip={compactPodTabs ? "Conversations" : undefined}
              icon={MessageChatSquare}
            />
            <TabsTrigger
              value="tasks"
              label={compactPodTabs ? undefined : "Tasks"}
              tooltip={compactPodTabs ? "Tasks" : undefined}
              icon={CheckCircle}
            />
            <TabsTrigger
              value="files"
              label={compactPodTabs ? undefined : "Files"}
              tooltip={compactPodTabs ? "Files" : undefined}
              icon={Folder}
            />
            <TabsTrigger
              value="settings"
              label={compactPodTabs ? undefined : "Settings"}
              tooltip={compactPodTabs ? "Settings" : undefined}
              icon={Settings01}
            />
          </TabsList>
        </div>

        <PodPageContent
          podInfo={podInfo}
          onTabChange={handleTabChange}
          podUiPreferences={podUiPreferences}
          setPodUiPreferences={setPodUiPreferences}
          mutatePodInfo={mutatePodInfo}
          isInvitePanelOpen={isInvitePanelOpen}
          setIsInvitePanelOpen={setIsInvitePanelOpen}
        />
      </Tabs>
    </div>
  );
}
