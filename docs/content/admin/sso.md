---
title: Sign-in & SSO
description: How members sign in to Uday — email codes by default, SSO enforced per domain through the identity provider — and what admins control.
order: 6
---

# Sign-in & SSO

Uday has no passwords. Members sign in with an emailed one-time code by default, and companies that need single sign-on get it enforced for their domain through the identity provider that operates Uday's sign-in.

## How sign-in works

1. A member enters their email address at the workspace sign-in page.
2. Uday emails a one-time code.
3. The member enters the code and is in. There is no password to remember, reset, or leak.

When single sign-on is enforced for your company's domain, the flow changes: members with an email on that domain are sent to your corporate identity provider instead of being offered a code. This is configured per domain, not per workspace, and it is set up with Prossima rather than in the app.

## What admins control

| Setting | Where | Notes |
|---|---|---|
| Who has access | **Admin > People** | Invite members by email; revoke them when they leave |
| Each member's role | **Admin > People** | See [Roles, groups & permissions](governance) |
| Verified domains | **Admin > Identity & Provisioning** | Domains associated with the workspace |
| SSO enforcement for a domain | With Prossima | Not a self-serve setting — see below |

:::note No in-product SAML or SCIM configuration
Uday's sign-in is operated by Prossima's identity provider. There are no SAML metadata forms or SCIM provisioning screens in the admin panel to fill in. To enable SSO for your domain, or to change how it behaves, contact Prossima support — they configure it on the identity side, and it takes effect for every account on the domain.
:::

## Inviting and removing members

To add people:

1. Go to **Admin > People**.
2. Click **Invite members**.
3. Enter email addresses and choose a role for the batch.
4. Send. Each invitee receives an email with a link in.

Removing a member revokes their access to the workspace.

:::caution Removal stops their schedules too
Revoking a member deletes every trigger and schedule they created — agents they automated stop running on schedule. See [Managing agents](agents-management) for how to re-home important automations before someone leaves.
:::

## Member sessions

A signed-in member stays signed in until their session expires or they sign out from the account menu. Revoking the member from **Admin > People** ends their workspace access regardless of session state. If you ever need every member's session invalidated at once — for example after a security event — contact Prossima support.

## Sign-in troubleshooting

| Problem | Fix |
|---|---|
| A member never receives the code | Have them check spam, and confirm the invite used exactly their email address |
| No code option appears | SSO is enforced for their domain — they should continue through your identity provider |
| A member can't get past the identity provider | Their account on the provider side needs attention; your IT team or Prossima can help |
| "You don't have access to this workspace" | They may be signing in with a different email than the one invited — check **Admin > People** |

Still stuck? See [Support](../support).
