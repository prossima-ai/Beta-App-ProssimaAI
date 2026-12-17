import {
  isDemoUser,
  markDemoUser,
  resetDemoUserToFactory,
  unmarkDemoUser,
} from "@app/lib/api/demo_user";
import { createPlugin } from "@app/lib/api/poke/types";
import { UserResource } from "@app/lib/resources/user_resource";
import { isEmailValid } from "@app/lib/utils";
import { mapToEnumValues } from "@app/types/poke/plugins";
import { Err, Ok } from "@app/types/shared/result";
import { assertNever } from "@app/types/shared/utils/assert_never";

const DEMO_USER_ACTIONS = ["mark", "unmark", "reset"] as const;
type DemoUserAction = (typeof DEMO_USER_ACTIONS)[number];

function isDemoUserAction(value: string): value is DemoUserAction {
  return (DEMO_USER_ACTIONS as readonly string[]).includes(value);
}

export const demoUserPlugin = createPlugin({
  manifest: {
    id: "demo-user",
    name: "Manage Demo User",
    description:
      "Mark or unmark a user as the demo user for this workspace (factory reset on every login), or run the factory reset now",
    resourceTypes: ["workspaces"],
    warning:
      "mark/reset will factory-reset the workspace for that user: all conversations, demo-authored agents, user-created spaces and tool connections in this workspace are permanently deleted. Intended for a dedicated demo workspace only.",
    args: {
      email: {
        type: "string",
        label: "Email",
        description: "Email of the demo user",
        required: true,
      },
      action: {
        type: "enum",
        label: "Action",
        description: "mark, unmark, or reset now",
        values: mapToEnumValues(DEMO_USER_ACTIONS, (action) => ({
          label: action,
          value: action,
        })),
        multiple: false,
        required: true,
      },
    },
    requiredRoles: ["support"],
  },
  execute: async (auth, _, args) => {
    const workspace = auth.getNonNullableWorkspace();

    const email = args.email.trim().toLowerCase();
    if (!isEmailValid(email)) {
      return new Err(new Error(`Invalid email address: ${args.email}`));
    }

    const user = await UserResource.fetchByEmail(email);
    if (!user) {
      return new Err(new Error(`No user found for email: ${email}`));
    }

    const [actionArg] = args.action;
    if (!actionArg || !isDemoUserAction(actionArg)) {
      return new Err(
        new Error(`Action must be one of: ${DEMO_USER_ACTIONS.join(", ")}`)
      );
    }
    const action = actionArg;

    switch (action) {
      case "mark": {
        await markDemoUser(user, workspace.id);
        return new Ok({
          display: "text",
          value: `User ${email} is now the demo user for workspace ${workspace.sId}. Every login will factory-reset the workspace and replay the full onboarding experience.`,
        });
      }

      case "unmark": {
        if (!(await isDemoUser(user, workspace.id))) {
          return new Ok({
            display: "text",
            value: `User ${email} was not marked as demo user for workspace ${workspace.sId}.`,
          });
        }
        await unmarkDemoUser(user, workspace.id);
        return new Ok({
          display: "text",
          value: `User ${email} is no longer the demo user for workspace ${workspace.sId}.`,
        });
      }

      case "reset": {
        if (!(await isDemoUser(user, workspace.id))) {
          return new Err(
            new Error(
              `User ${email} is not marked as demo user for workspace ${workspace.sId}; mark them first.`
            )
          );
        }

        const resetRes = await resetDemoUserToFactory({ user, workspace });
        if (resetRes.isErr()) {
          return new Err(resetRes.error);
        }

        const summary = resetRes.value;
        return new Ok({
          display: "text",
          value: `Demo workspace ${workspace.sId} reset for ${email}.
  - conversations deleted: ${summary.conversationsDeleted}
  - agents deleted: ${summary.agentsDeleted}
  - spaces deleted: ${summary.spacesDeleted}
  - tool connections deleted: ${summary.connectionsDeleted}
  - errors: ${summary.errors.length}${
    summary.errors.length > 0 ? `\n  - ${summary.errors.join("\n  - ")}` : ""
  }`,
        });
      }

      default:
        return new Err(new Error(assertNever(action)));
    }
  },
});
