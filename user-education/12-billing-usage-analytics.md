# Module 12 — Billing, Usage & Analytics

*Track: Admin. Plans and ₹ prepaid packs, the credit pool, seats and spend limits, and workspace analytics.*

## Plans & checkout

1. **Plans (Free / Pro / Max)** — Free: 500 lifetime credits; Pro: $30/seat/mo with 8,000 monthly credits; Max: $150/seat/mo with 40,000.
2. **Monthly / Yearly switch ("Save 20%")** — Billing period toggle used on every plan-selection screen.
3. **Stripe checkout** — Embedded two-pane payment: order summary plus card entry, then a live 3-step activation stepper.
4. **Promotion codes** — Add a promo code at checkout; shows as a removable chip with its discount.
5. **Payment processing page** — Automatic status polling after a hosted payment redirect, with recovery path on error.
6. **Subscription page ("Manage your plan")** — Current plan chip with trial days left, cancel/resume, per-seat billing estimate, and upgrade cards.
7. **Stripe billing portal** — "Your billing dashboard on Stripe" for invoices and payment methods.

## Prepaid packs (India)

8. **Prepaid packs (₹ via Razorpay)** — One-time packs paid in rupees on a hosted Razorpay page (UPI/cards/netbanking): Pro Pack ₹2,499 and Max Pack ₹9,999 for 30 days of that tier plus credits.
9. **Pack activation status** — Live polling and toasts ("Pro Pack activated") as the payment is confirmed.
10. **Redeem an access code** — Enter an operator-issued code to unlock a plan for a fixed number of days, payment-free.

## Billing pages

11. **Billing page tabs** — Billing information (plan, seats, editable details), Invoices (next + recent), and Coupons.
12. **Free-seat meter** — "X of Y free seats used" progress card on the free plan, with an "Upgrade a member" shortcut.

## The Usage page

13. **Workspace credit pool** — Headline consumed/total credits meter with overage label and "Top up" button.
14. **Members usage table** — Sortable per-member credits this month, seat, group, and spend limit; searchable and filterable.
15. **Change / remove a seat** — Move a member between Free/Pro/Max seats, with cost preview.
16. **Edit spend limit** — Cap an individual member's monthly credit usage.
17. **Bulk member actions** — Select across pages for batch spend-limit or batch seat changes.
18. **Upgrade requests ("Requests" tab)** — Members' asks for more limit; admins approve (seat/limit modal) or deny.
19. **Groups tab** — Per-group spend limits and model-tier pickers.
20. **Top-ups history & Buy credits** — Past purchases with expiry, and the top-up dialog with presets and coupons.
21. **Usage settings** — Default per-user limit, upgrade-request handling, auto-upgrade seats, API monthly limit, and threshold notifications.
22. **Model access tiers** — Set the workspace tier and published-agent overrides for which models members get.

## Limits users hit

23. **Reached-limit popups** — Tailored blockers (trial limit, fair usage, credit quota, no seat, workspace out of credits) routing admins to the fix.
24. **Usage banner in chat** — The 80%/100% warnings members see before hitting a cap (Module 02).

## Analytics

25. **Analytics page & time range** — "Track how your team uses Uday" across a chosen period.
26. **Overview cards** — Total members and active users at a glance.
27. **Credits usage chart** — Group by usage type, agent, user, source, or API key; daily/weekly/monthly, with clickable filter chips.
28. **Users by credits table** — Per-member messages, credits, and top agents; click a row to filter everything to that user.
29. **Agents by credits table** — Per-agent spend, model, users, and top skills; click to filter.
30. **Workspace usage chart** — Messages/conversations and active-user trends with CSV download.
31. **Source chart** — Message volume by origin (web, Slack, API…).
32. **Tool & skill usage charts** — Executions and users over time per tool and per skill.
33. **Analytics exports (CSV)** — Download any of 10 tables (usage, users, agents, skills, tools, feedback…) for offline analysis.

## Personal money matters (everyone)

34. **"Your Credits" (personal)** — Your own balance, reset date, and priciest conversations (Module 04).
35. **Credit cost per message** — The "…" menu on any agent answer shows what it cost (Module 02).
