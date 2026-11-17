---
title: Web sessions: portal login
description: Let an agent log into an external portal on your behalf — captcha and SMS OTP relayed through the conversation — then browse it authenticated.
order: 8
---

# Web sessions: portal login

Web sessions let an agent use a **real browser** on your behalf: fetch pages that block bots or need JavaScript, and — the part nothing else does — **log into an external portal through the conversation**, with the captcha and the SMS one-time password relayed by you. Once logged in, the agent browses the portal authenticated until that session expires.

The login relay is configured per portal. Today that portal is **IREPS**, the Indian Railways e-procurement system used for tender tracking — see [Tracking government tenders](../use-cases/tender-tracking) for the full playbook built on it.

:::note Public pages don't need this
For pages that aren't behind a login, agents normally use [Web search & browse](web-search-and-browse). Web sessions kick in when a site blocks plain fetching, needs JavaScript to render, or needs the login. The fetch tool itself works for any URL.
:::

## The login flow, step by step

You never hand over a password. The portal's own login flow runs in a managed browser session, and the two things only a human can provide — the captcha and the OTP — pass through the conversation:

1. **The agent asks for your registered mobile number.** It asks you for it every time — it is instructed never to invent one or reuse one from memory.
2. **It opens the portal's login page** and enters the mobile number. The captcha comes next, with two modes:
   - **Auto** (the default) — the service solves the captcha itself when it can and goes straight to the OTP step.
   - **Human** — the captcha image is shown in the conversation and you type the code. Ask for this mode any time you'd rather read it yourself ("log in and show me the captcha").
3. **The portal sends an OTP by SMS** to your phone. This only happens after the captcha is accepted — a failed captcha attempt costs nothing and sends no SMS.
4. **You relay the OTP in the chat** ("the code is 483920"). The agent submits it, the session is stored, and fetches for that portal now run authenticated — until the session expires.

## What the agent can do then

On IREPS, the agent browses tender listings and tender detail pages the way you would: it can apply the portal's search form and click through to results — pages whose content only appears after a "Show Results"-style interaction are handled by applying fill/click steps to the loaded page before reading it. A screenshot of any fetched page is available on request, useful when the layout matters more than the text.

Before a portal-dependent run, the agent can check the session state first (`web_session_status`) so an expired session is caught before any wasted fetches.

## Security notes

- **What persists is the session, nothing else.** The stored state for a portal is its authenticated browser session (its cookies), with a timestamp. Your mobile number and the OTP are used within the login relay and are not kept beyond it.
- **The mobile number is yours to give, per login.** The agent asks you for it rather than remembering it — a phone number is user data, not a stored credential.
- **Sessions are deliberately short-lived.** When a portal session expires, the agent tells you login is needed again and re-runs the flow — that's by design, and it's on the [known limitations](../support/known-limitations) registry.
- **Login steps run at low approval** — the first one asks for your approval, with an always-allow option if you want the relay to proceed without pausing.

## Actions

| Action | What it does | Approval |
|---|---|---|
| `web_session_fetch` | Fetch any URL through a real browser — JavaScript rendered, authenticated where a stored session exists for the domain. Optional fill/click steps for pages whose data appears only after an interaction, and an optional screenshot. | None |
| `web_session_status` | Report the stored session state for a configured portal: `none`, `awaiting_captcha`, `awaiting_otp`, `logged_in`, `login_failed`, or `expired`. | None |
| `web_session_login_start` | Start the login relay: opens the portal's login page with your registered mobile number (8–15 digits, asked from you) and returns the captcha — auto-solved or handed to you per the `solve` mode. | Low |
| `web_session_login_submit_captcha` | Submit the captcha code exactly as you read it. On acceptance the portal sends the SMS OTP. | Low |
| `web_session_login_submit_otp` | Submit the 4–6 digit OTP from your SMS. On success the session is stored and fetches run authenticated. | Low |

Approval levels are explained in [Tools](.).

## Availability

Web sessions need no connection screen — there's no account to authorize beyond the login relay itself. The tools are enabled per workspace for the portals in use; if an agent reports it doesn't have them where you need them, raise it via [Support](../support).

## Troubleshooting

- **"Login required" mid-run** — the portal session expired. The agent restarts the relay: mobile number (it asks again), captcha, fresh OTP. Portal sessions are short-lived by design.
- **Captcha rejected** — the agent shows a fresh captcha; type the new one carefully. But **never hammer the OTP step**: most portals cap OTP requests per hour, so a rejected OTP should be retried sparingly, not blasted.
- **A very large page comes back truncated** — fetched page text is capped (about 50,000 characters). The agent narrows the fetch (a specific results page rather than everything) or takes a screenshot instead.
- **A site other than IREPS needs a login** — the fetch works for any URL, but the login relay only exists for configured portals. Ask about adding the portal before building a workflow that depends on it.

## Example

```
@agent Log into IREPS and list the tenders published since yesterday, with closing dates
```

The agent asks for your registered mobile number, handles the captcha (or shows it to you), asks for the OTP when the SMS arrives, then reads the tender listing and reports what's new. Combined with a [memory ledger](agent-memory) of already-reported tenders, this becomes the [tender-tracking playbook](../use-cases/tender-tracking).
