import { AgentDetailsSheet } from "@app/components/assistant/details/AgentDetailsSheet";
import { ACTION_BUTTONS_CONTAINER_ID } from "@app/components/spaces/SpacePageHeaders";
import { SpaceSearchContext } from "@app/components/spaces/search/SpaceSearchContext";
import { UsedByButton } from "@app/components/spaces/UsedByButton";
import { useActionButtonsPortal } from "@app/hooks/useActionButtonsPortal";
import { MCP_SPECIFICATION } from "@app/lib/actions/utils_ui";
import { useAuth, useFeatureFlags } from "@app/lib/auth/AuthContext";
import { CATEGORY_DETAILS } from "@app/lib/spaces";
import { useWorkspacePermissions } from "@app/lib/swr/permissions";
import { useSpaceInfo } from "@app/lib/swr/spaces";
import { DATA_SOURCE_VIEW_CATEGORIES } from "@app/types/api/public/spaces";
import type { AgentsUsageType } from "@app/types/data_source";
import { removeNulls } from "@app/types/shared/utils/general";
import type { SpaceType } from "@app/types/space";
import type { WorkspaceType } from "@app/types/user";
import {
  Button,
  CloudArrowLeftRight,
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Globe01,
  Icon,
  Plus,
  Settings01,
  Spinner,
  Terminal,
  Upload01,
} from "@uday-tt/sparkle";
import type { ComponentType } from "react";
import React from "react";

type RowData = {
  category: string;
  name: string;
  icon: ComponentType;
  usage: AgentsUsageType;
  count: number;
  onClick?: () => void;
};

type SpaceCategoriesListProps = {
  isAdmin: boolean;
  canWriteInSpace: boolean;
  onButtonClick?: () => void;
  onSelect: (category: string) => void;
  owner: WorkspaceType;
  space: SpaceType;
};

export const SpaceCategoriesList = ({
  isAdmin,
  onButtonClick,
  canWriteInSpace,
  onSelect,
  owner,
  space,
}: SpaceCategoriesListProps) => {
  const { spaceInfo, isSpaceInfoLoading } = useSpaceInfo({
    workspaceId: owner.sId,
    spaceId: space.sId,
  });

  const { user } = useAuth();
  const { hasFeature } = useFeatureFlags();
  const { hasPermission } = useWorkspacePermissions();
  const canAdministrateApps = hasPermission("admin", "uday_app");
  const { setIsSearchDisabled } = React.useContext(SpaceSearchContext);

  const [assistantId, setAssistantId] = React.useState<string | null>(null);

  const rows: RowData[] = spaceInfo
    ? removeNulls(
        DATA_SOURCE_VIEW_CATEGORIES.map((category) =>
          spaceInfo.categories[category] &&
          spaceInfo.categories[category].count > 0 &&
          hasFeature(CATEGORY_DETAILS[category].flag)
            ? {
                category,
                ...spaceInfo.categories[category],
                name: CATEGORY_DETAILS[category].label,
                icon: CATEGORY_DETAILS[category].icon,
                onClick: () => onSelect(category),
              }
            : null
        )
      )
    : [];

  React.useEffect(() => {
    if (rows.length === 0) {
      setIsSearchDisabled(true);
    } else {
      setIsSearchDisabled(false);
    }
  }, [rows.length, setIsSearchDisabled]);

  const { portalToHeader } = useActionButtonsPortal({
    containerId: ACTION_BUTTONS_CONTAINER_ID,
  });

  if (isSpaceInfoLoading) {
    return (
      <div className="mt-8 flex justify-center">
        <Spinner />
      </div>
    );
  }

  const actionButtons = (
    <>
      {isAdmin && onButtonClick && space.kind === "regular" && (
        <Button
          label="Space settings"
          icon={Settings01}
          onClick={onButtonClick}
          variant="outline"
        />
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="highlight" label="Add data" icon={Plus} isSelect />
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem
            disabled={!isAdmin && !canWriteInSpace}
            href={`/w/${owner.sId}/spaces/${space.sId}/categories/managed?modal=managed`}
            icon={CloudArrowLeftRight}
            label="Connected Data"
          />
          <DropdownMenuItem
            disabled={!canWriteInSpace}
            href={`/w/${owner.sId}/spaces/${space.sId}/categories/folder`}
            icon={Upload01}
            label="Upload Data"
          />
          <DropdownMenuItem
            disabled={!canWriteInSpace}
            href={`/w/${owner.sId}/spaces/${space.sId}/categories/website?modal=website`}
            icon={Globe01}
            label="Scrape a website"
          />
          {hasFeature("legacy_uday_apps") && (
            <DropdownMenuItem
              disabled={!canAdministrateApps || !canWriteInSpace}
              href={`/w/${owner.sId}/spaces/${space.sId}/categories/apps?modal=apps`}
              icon={Terminal}
              label="Create a Uday App"
            />
          )}
          <DropdownMenuItem
            disabled={!isAdmin}
            href={`/w/${owner.sId}/spaces/${space.sId}/categories/actions?modal=tools`}
            icon={MCP_SPECIFICATION.cardIcon}
            label="Tools"
          />
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );

  const isEmpty = rows.length === 0;

  return (
    <>
      <AgentDetailsSheet
        owner={owner}
        user={user}
        agentId={assistantId}
        onClose={() => setAssistantId(null)}
      />
      {isEmpty && (
        <div
          className={cn(
            "flex h-36 w-full items-center justify-center gap-2 rounded-2xl",
            "bg-muted-background"
          )}
        >
          {actionButtons}
        </div>
      )}
      {!isEmpty && portalToHeader(actionButtons)}
      {rows.length > 0 && (
        <div className="grid grid-cols-1 gap-5 pb-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((row) => (
            <div
              key={row.category}
              role="link"
              tabIndex={0}
              onClick={row.onClick}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  row.onClick?.();
                }
              }}
              className="flex cursor-pointer flex-col gap-4 rounded-[18px] border border-border bg-panel-background p-5 transition-all hover:-translate-y-px hover:shadow-md"
            >
              <div className="flex h-[46px] w-[46px] items-center justify-center rounded-[14px] bg-highlight-50 text-highlight">
                <Icon visual={row.icon} size="md" />
              </div>
              <div>
                <div className="text-[17px] font-semibold leading-[1.3] tracking-[-0.01em] text-foreground">
                  {row.name}
                </div>
                <div className="mt-0.5 text-[13px] text-muted-foreground">
                  {row.count} {row.count === 1 ? "item" : "items"}
                </div>
              </div>
              <div
                className="mt-auto border-t border-border pt-4"
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
              >
                <UsedByButton usage={row.usage} onItemClick={setAssistantId} />
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
};
