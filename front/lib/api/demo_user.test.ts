import {
  isDemoUser,
  markDemoUser,
  maybeResetDemoUserToFactory,
} from "@app/lib/api/demo_user";
import { Authenticator } from "@app/lib/auth";
import type { ExternalUser } from "@app/lib/iam/provider";
import {
  AgentConfigurationModel,
  AgentUserRelationModel,
} from "@app/lib/models/agent/agent";
import { ConversationModel } from "@app/lib/models/agent/conversation";
import { SpaceModel } from "@app/lib/resources/storage/models/spaces";
import { UserMetadataModel } from "@app/lib/resources/storage/models/user";
import { UserResource } from "@app/lib/resources/user_resource";
import { AgentConfigurationFactory } from "@app/tests/utils/AgentConfigurationFactory";
import { ConversationFactory } from "@app/tests/utils/ConversationFactory";
import { createResourceTest } from "@app/tests/utils/generic_resource_tests";
import { MembershipFactory } from "@app/tests/utils/MembershipFactory";
import { SpaceFactory } from "@app/tests/utils/SpaceFactory";
import { UserFactory } from "@app/tests/utils/UserFactory";
import { WorkspaceFactory } from "@app/tests/utils/WorkspaceFactory";
import { ONBOARDING_PROFILE_PENDING_METADATA_KEY } from "@app/types/onboarding";
import type { SpaceKind } from "@app/types/space";
import type { LightWorkspaceType } from "@app/types/user";
import { beforeEach, describe, expect, it } from "vitest";

function externalUserFor(overrides?: {
  givenName?: string;
  familyName?: string;
}): ExternalUser {
  return {
    email: "demo@prossimatech.com",
    email_verified: true,
    name: "Demo User",
    nickname: "demo",
    workOSUserId: "workos-demo",
    given_name: overrides?.givenName ?? "Demo",
    family_name: overrides?.familyName ?? "User",
  };
}

describe("demo user factory reset", () => {
  let workspace: LightWorkspaceType;
  let user: UserResource;
  let authenticator: Authenticator;
  let globalSpaceId: number;

  beforeEach(async () => {
    const resources = await createResourceTest({ role: "admin" });
    workspace = resources.workspace;
    user = resources.user;
    authenticator = resources.authenticator;
    globalSpaceId = resources.globalSpace.id;
  });

  it("is a no-op for a user without the demo marker", async () => {
    const agent = await AgentConfigurationFactory.createTestAgent(
      authenticator,
      { name: "KeeperAgent" }
    );
    await ConversationFactory.create(authenticator, {
      agentConfigurationId: agent.sId,
      messagesCreatedAt: [new Date()],
      spaceId: globalSpaceId,
    });
    await user.setMetadata("job_type", "marketing");

    const resetRan = await maybeResetDemoUserToFactory({
      user,
      workspace,
      externalUser: externalUserFor(),
    });

    expect(resetRan).toBe(false);
    expect(
      await ConversationModel.count({ where: { workspaceId: workspace.id } })
    ).toBe(1);
    expect((await user.getMetadata("job_type"))?.value).toBe("marketing");
  });

  it("resets a demo user to first-login state", async () => {
    const agent = await AgentConfigurationFactory.createTestAgent(
      authenticator,
      { name: "DemoAgent" }
    );
    await ConversationFactory.create(authenticator, {
      agentConfigurationId: agent.sId,
      messagesCreatedAt: [new Date()],
      spaceId: globalSpaceId,
    });
    await ConversationFactory.create(authenticator, {
      agentConfigurationId: agent.sId,
      messagesCreatedAt: [new Date()],
      spaceId: globalSpaceId,
    });
    // Simulate completed onboarding selections and demo residue.
    await user.setMetadata("job_type", "marketing");
    await user.setMetadata("onboarding:email_provider", "google");
    await user.setMetadata(ONBOARDING_PROFILE_PENDING_METADATA_KEY, "false");
    await user.setMetadata("onboarding:conversation", "true", workspace.id);
    await user.setMetadata("favorite_platforms", '["slack"]', workspace.id);
    await user.setMetadata("navigationSelection", "assistants");
    await AgentUserRelationModel.create({
      workspaceId: workspace.id,
      userId: user.id,
      agentConfiguration: agent.sId,
      favorite: true,
    });

    await markDemoUser(user, workspace.id);
    expect(await isDemoUser(user, workspace.id)).toBe(true);

    const resetRan = await maybeResetDemoUserToFactory({
      user,
      workspace,
      externalUser: externalUserFor({
        givenName: "Demo",
        familyName: "Operator",
      }),
    });

    expect(resetRan).toBe(true);

    // All conversations in the demo workspace are destroyed: the onboarding
    // conversation gate (zero conversations) re-arms.
    expect(
      await ConversationModel.count({ where: { workspaceId: workspace.id } })
    ).toBe(0);

    // Agents authored by the demo user, and their favorites, are deleted.
    expect(
      await AgentConfigurationModel.count({
        where: { workspaceId: workspace.id, authorId: user.id },
      })
    ).toBe(0);
    expect(
      await AgentUserRelationModel.count({ where: { userId: user.id } })
    ).toBe(0);

    // Onboarding selections are cleared and the pending marker re-armed.
    const refetched = await UserResource.fetchById(user.sId);
    if (!refetched) {
      throw new Error("user must still exist after reset");
    }
    expect(await refetched.getMetadata("job_type")).toBeNull();
    expect(await refetched.getMetadata("onboarding:email_provider")).toBeNull();
    expect(
      await refetched.getMetadata("onboarding:conversation", workspace.id)
    ).toBeNull();
    expect(
      await refetched.getMetadata("favorite_platforms", workspace.id)
    ).toBeNull();
    expect(await refetched.getMetadata("navigationSelection")).toBeNull();
    expect(
      (await refetched.getMetadata(ONBOARDING_PROFILE_PENDING_METADATA_KEY))
        ?.value
    ).toBe("true");

    // The demo marker survives the metadata wipe.
    expect(await isDemoUser(refetched, workspace.id)).toBe(true);

    // First-login state is re-armed and the name restored from the identity
    // provider, like a genuine first login.
    expect(refetched.lastLoginAt).toBeNull();
    expect(refetched.firstName).toBe("Demo");
    expect(refetched.lastName).toBe("Operator");
  });

  it("deletes user-created spaces but keeps the default ones", async () => {
    const fullWorkspace = await WorkspaceFactory.basic();
    const spaceUser = await UserFactory.basic();
    await SpaceFactory.defaults(
      await Authenticator.internalAdminForWorkspace(fullWorkspace.sId)
    );
    await MembershipFactory.associate(fullWorkspace, spaceUser, {
      role: "admin",
    });
    await SpaceFactory.regular(fullWorkspace);
    await markDemoUser(spaceUser, fullWorkspace.id);

    const resetRan = await maybeResetDemoUserToFactory({
      user: spaceUser,
      workspace: fullWorkspace,
      externalUser: externalUserFor(),
    });

    expect(resetRan).toBe(true);
    const remainingSpaces = await SpaceModel.findAll({
      where: { workspaceId: fullWorkspace.id },
      attributes: ["kind"],
    });
    expect(
      remainingSpaces.filter((s) => s.kind === ("regular" satisfies SpaceKind))
        .length
    ).toBe(0);
    expect(
      remainingSpaces.filter((s) => s.kind === ("global" satisfies SpaceKind))
        .length
    ).toBe(1);
  });

  it("does not reset when the marker is scoped to another workspace", async () => {
    const other = await createResourceTest({ role: "admin" });
    // Marker scoped to `workspace`, but the login targets `other.workspace`.
    await markDemoUser(user, workspace.id);

    const resetRan = await maybeResetDemoUserToFactory({
      user: other.user,
      workspace: other.workspace,
      externalUser: externalUserFor(),
    });

    expect(resetRan).toBe(false);
    // The marker itself is untouched for its own workspace.
    expect(await isDemoUser(user, workspace.id)).toBe(true);
    expect(
      await UserMetadataModel.count({
        where: { userId: user.id, key: "demo_user" },
      })
    ).toBe(1);
  });
});
