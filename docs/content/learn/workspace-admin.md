---
title: Workspace administration
description: Lesson 11 of the Admin track — people, roles, security, governance, branding, model access, and experimental features.
order: 11
---

# Workspace administration

*Track: Admin. People, roles, security, governance, branding, model access, and experimental features.*

## People: members & invitations

The **People page** (Members | Groups) is the admin hub for the team. **Invite members by email** in bulk with roles — blocked with guidance when seats or payment get in the way — and toggle between the **Members and Invitations** views with live search. **Roles** come in four flavors (admin / manager / builder / member), each explained in its dropdown; promote, demote, or **revoke access** from any row. Members synced from your directory show as **"Provisioned"** with their role locked, and pending invites can be resent, revoked, or re-roled.

## Groups

**Create a group**, pick its members once, and reuse it everywhere permissions appear. **Manual** groups are edited here; **Provisioned** groups sync read-only from your identity provider. The classic use: restrict **Space access by group** instead of person-by-person.

Learn more: [Admin quickstart](../admin/quickstart) · [Spaces](../admin/spaces)

## Workspace settings

The **Workspace Settings page** holds the name and preferences: the **default agent** pre-selected in new conversations, **capability toggles** (sharing, voice, email agents, private URLs, analytics, audit logs…), **messaging bots** for Slack / Teams / Discord, and **branding** — upload a company logo for shared frames and a square icon for whitelabeling.

## Governance

The **Governance page** is group-based control: **capability rows** set who can create or publish agents and skills, invite people, share by link, or reach billing and security — Everyone, Groups, or Admins only. **Pods policies** cover open Pods and Pod knowledge, and the **audit logs toggle** feeds the IT & Security portal.

Learn more: [Governance](../admin/governance) · [Agents management](../admin/agents-management)

## Identity & security (IT & Security)

The **Identity and Provisioning page** is the one-panel home for: **domain verification** (unlocks SSO, auto-join, and MCP connections), **Single Sign-On** setup, **auto-join by domain** so verified-domain emails join automatically, **directory sync (SCIM)** to provision users and groups from your identity provider, and the **Audit Logs portal** with SIEM export.

Learn more: [SSO](../admin/sso)

## Model providers

The **Model Providers page** chooses which AI providers and models the workspace can use, with per-provider toggles. On bring-your-own-key plans, manage **BYOK keys** here; **regional models only** restricts to region-hosted models for compliance; the **default embedding model** sets how knowledge is indexed; and **model access tiers** (managed on the Usage page) decide which models members get.

Learn more: [Choosing a model](../agents/choosing-a-model) · [Billing & usage](billing-usage-analytics)

## Labs

The **Exploratory features page (Labs)** is the beta catalog — features may change or disappear, each with Manage or Request access. A favorite: **meeting transcripts**, processing Gong or Drive recordings into minutes via a chosen agent.

## Developers' admin pages

Admins also own the developer surface: **API keys** (role, Spaces, monthly spending cap; shown once, revocable), **programmatic usage & credits** (cost graphs, CSV export), **Developer Secrets** (referenced by apps and MCP servers as `env.secrets.NAME`), **App Credentials** for custom apps, and the **self-improving skills settings** from Lesson 06.

Learn more: [API keys](../admin/api-keys) · [For developers](../developers)

:::tip Try it
Run the admin quickstart checklist against your workspace — ten minutes now saves the "who can invite people?" question later.
:::
