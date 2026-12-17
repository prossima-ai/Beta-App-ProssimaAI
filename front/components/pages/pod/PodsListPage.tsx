import { CreatePodModal } from "@app/components/assistant/conversation/CreatePodModal";
import { AgentSidebarMenu } from "@app/components/assistant/conversation/SidebarMenu";
import {
  useSetContentWidth,
  useSetNavChildren,
} from "@app/components/sparkle/AppLayoutContext";
import { CountedSegmentedControl } from "@app/components/sparkle/CountedSegmentedControl";
import { usePodConversationsSummary } from "@app/hooks/conversations/usePodConversations";
import { useWorkspace } from "@app/lib/auth/AuthContext";
import { useAppRouter } from "@app/lib/platform";
import { getSpaceIcon } from "@app/lib/spaces";
import { getPodRoute } from "@app/lib/utils/router";
import type { PodListItemType } from "@app/types/space";
import type { WorkspaceType } from "@app/types/user";
import {
  Button,
  Icon,
  LinkWrapper,
  Page,
  Plus,
  SearchInput,
  Spinner,
  Star01,
} from "@uday-tt/sparkle";
import { useMemo, useState } from "react";

interface PodCardProps {
  owner: WorkspaceType;
  pod: PodListItemType;
  unreadCount: number;
}

function PodCard({ owner, pod, unreadCount }: PodCardProps) {
  const PodIcon = getSpaceIcon(pod);

  return (
    <LinkWrapper
      href={getPodRoute(owner.sId, pod.sId)}
      className="group flex flex-col gap-4 rounded-[18px] border border-border bg-panel-background p-5 transition-all hover:-translate-y-px hover:shadow-md"
    >
      <div className="flex items-start justify-between">
        <div className="flex h-[46px] w-[46px] items-center justify-center rounded-[14px] bg-highlight-50 text-highlight">
          <Icon visual={PodIcon} size="md" />
        </div>
        {pod.isStarred && (
          <span className="text-highlight" aria-label="Starred">
            <Icon visual={Star01} size="sm" />
          </span>
        )}
      </div>
      <div>
        <h3 className="text-[17px] font-semibold leading-[1.3] tracking-[-0.01em] text-foreground">
          {pod.name}
        </h3>
        <div className="mt-0.5 text-[13px] text-muted-foreground">
          Project pod · {pod.isRestricted ? "Restricted" : "Open"}
        </div>
      </div>
      {pod.description && (
        <p className="line-clamp-2 text-sm leading-[1.55] text-muted-foreground">
          {pod.description}
        </p>
      )}
      <div className="mt-auto flex items-center justify-between gap-3 border-t border-border pt-4 text-[13px] text-muted-foreground">
        <span>
          {pod.archivedAt
            ? "Archived"
            : pod.isMember
              ? "Member"
              : "Not a member"}
        </span>
        {unreadCount > 0 && (
          <span className="font-medium text-highlight">
            {unreadCount} unread
          </span>
        )}
      </div>
    </LinkWrapper>
  );
}

interface PodCardItem {
  pod: PodListItemType;
  unreadCount: number;
}

type PodView = "all" | "starred" | "archived";

export function PodsListPage() {
  const owner = useWorkspace();
  const router = useAppRouter();
  const [isCreatePodModalOpen, setIsCreatePodModalOpen] = useState(false);
  const [view, setView] = useState<PodView>("all");
  const [searchTerm, setSearchTerm] = useState("");

  const navChildren = useMemo(
    () => <AgentSidebarMenu owner={owner} />,
    [owner]
  );
  useSetNavChildren(navChildren);
  useSetContentWidth("wide");

  const { summary, isLoading } = usePodConversationsSummary({
    workspaceId: owner.sId,
  });

  const { items, counts } = useMemo(() => {
    const mapped: PodCardItem[] = summary.map(
      ({ space, unreadConversations, nonParticipantUnreadConversations }) => ({
        pod: space,
        unreadCount:
          unreadConversations.length + nonParticipantUnreadConversations.length,
      })
    );
    return {
      items: mapped,
      counts: {
        all: mapped.filter(({ pod }) => !pod.archivedAt).length,
        starred: mapped.filter(({ pod }) => pod.isStarred && !pod.archivedAt)
          .length,
        archived: mapped.filter(({ pod }) => pod.archivedAt !== null).length,
      },
    };
  }, [summary]);

  const visibleItems = useMemo(() => {
    const byView = items.filter(({ pod }) => {
      if (view === "archived") {
        return pod.archivedAt !== null;
      }
      if (view === "starred") {
        return pod.isStarred && !pod.archivedAt;
      }
      return !pod.archivedAt;
    });
    const q = searchTerm.trim().toLowerCase();
    if (!q) {
      return byView;
    }
    return byView.filter(
      ({ pod }) =>
        pod.name.toLowerCase().includes(q) ||
        (pod.description ?? "").toLowerCase().includes(q)
    );
  }, [items, view, searchTerm]);

  return (
    <div className="flex w-full flex-col gap-8 pb-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <Page.Header
          title="Pods"
          description="Shared spaces where your team and its agents work on a goal together."
        />
        <Button
          variant="highlight"
          icon={Plus}
          label="New Pod"
          className="shrink-0"
          onClick={() => setIsCreatePodModalOpen(true)}
        />
      </div>
      <Page.Vertical gap="md" align="stretch">
        {items.length > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            <SearchInput
              placeholder="Search pods"
              value={searchTerm}
              name="search-pods"
              onChange={setSearchTerm}
              className="w-full sm:w-[280px]"
            />
            <CountedSegmentedControl
              ariaLabel="Pod views"
              value={view}
              onChange={setView}
              items={[
                { value: "all", label: "All", count: counts.all },
                { value: "starred", label: "Starred", count: counts.starred },
                {
                  value: "archived",
                  label: "Archived",
                  count: counts.archived,
                },
              ]}
            />
          </div>
        )}
        {isLoading ? (
          <div className="mt-8 flex justify-center">
            <Spinner size="lg" />
          </div>
        ) : summary.length === 0 ? (
          <div className="mt-8 flex flex-col items-center gap-4 text-muted-foreground">
            <p>No pods yet.</p>
            <Button
              variant="highlight"
              icon={Plus}
              label="Create your first Pod"
              onClick={() => setIsCreatePodModalOpen(true)}
            />
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="mt-8 text-center text-sm text-muted-foreground">
            No pods match.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visibleItems.map(({ pod, unreadCount }) => (
              <PodCard
                key={pod.sId}
                owner={owner}
                pod={pod}
                unreadCount={unreadCount}
              />
            ))}
          </div>
        )}
      </Page.Vertical>

      <CreatePodModal
        isOpen={isCreatePodModalOpen}
        onClose={() => setIsCreatePodModalOpen(false)}
        onCreated={(pod) => {
          void router.push(getPodRoute(owner.sId, pod.sId));
        }}
        owner={owner}
      />
    </div>
  );
}
