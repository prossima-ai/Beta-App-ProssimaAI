---
title: Billing, usage & analytics
description: Lesson 12 of the Admin track — plans and prepaid packs, the credit pool, seats and spend limits, and workspace analytics.
order: 12
---

# Billing, usage & analytics

*Track: Admin. Plans and ₹ prepaid packs, the credit pool, seats and spend limits, and workspace analytics.*

## Plans & checkout

The three plans: **Free** (500 lifetime credits), **Pro** ($30/seat/mo with 8,000 monthly credits), and **Max** ($150/seat/mo with 40,000). Every plan screen carries the **Monthly / Yearly "Save 20%"** switch. Checkout is an **embedded payment flow** — order summary plus card entry with a live 3-step activation stepper — and takes **promotion codes** (shown as removable chips). After any hosted payment redirect, a **processing page** polls status automatically and offers a recovery path on error.

The **subscription page** ("Manage your plan") shows the current plan, trial days left, cancel/resume, the per-seat estimate, and upgrade cards; the **billing portal** is your dashboard for invoices and payment methods.

Learn more: [Plans](../admin/billing/plans)

## Prepaid packs (India)

Indian workspaces can top up with **prepaid packs in rupees** — one-time payments on a hosted Razorpay page (UPI, cards, netbanking): **Pro Pack ₹2,499** and **Max Pack ₹9,999** for 30 days of that tier plus credits. **Activation is live**: polling and toasts confirm the moment payment lands. There's also a payment-free path — **redeem an operator-issued access code** for a fixed number of days.

Learn more: [Credit packs](../admin/billing/credit-packs) · [The wallet](../admin/billing/wallet)

## Billing pages

The **Billing page** has three tabs — plan and billing information, **Invoices** (next and recent), and Coupons. On the free plan, the **free-seat meter** tracks "X of Y free seats used" with an "Upgrade a member" shortcut.

## The Usage page

The headline is the **workspace credit pool**: consumed/total with overage label and a **Top up** button. The **members usage table** breaks credits down per member with seat, group, and spend limit — **change seats**, **edit spend limits**, or do it in **bulk** across pages. Members asking for more land in the **Requests tab** for approve/deny; the **Groups tab** sets per-group limits and model tiers; **top-ups history** tracks purchases and expiry. Under **Usage settings**: default per-user limit, upgrade-request handling, auto-upgrade seats, the **API monthly limit**, and threshold notifications — plus **model access tiers** for which models members get.

Learn more: [Billing](../admin/billing)

## Limits users hit

When a member hits a cap, the blockers are **tailored popups** — trial limit, fair usage, credit quota, no seat, workspace out of credits — each routing admins to the fix. The first warning usually arrives earlier: the **80% / 100% usage banner** in chat, and the per-message **credit cost** in the "…" menu.

## Analytics

The **Analytics page** tracks how the team uses Uday over a chosen period. **Overview cards** count members and active users; the **credits usage chart** groups by usage type, agent, user, source, or API key; and the **users-by-credits** and **agents-by-credits** tables filter everything with one click. Add **workspace usage trends** (messages, conversations, active users), **message volume by source** (web, Slack, API…), **tool & skill usage charts**, and **CSV exports** of any table for offline analysis.

:::tip Try it
Open Analytics, filter the credits chart by agent, and find your most expensive agent — that's usually where a spend limit pays for itself.
:::
