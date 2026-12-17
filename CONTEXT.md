# CONTEXT

## Glossary

### WhatsApp integration

- **WhatsApp Connection** — a workspace's connected WhatsApp number, established through the in-product Embedded Signup flow. The workspace (not the platform) owns the number, its templates, its quality rating, and its messaging costs.

- **Phone Binding** — the record tying a teammate's phone number to their user, within one workspace. The workspace admin enters the numbers.

- **Verified Number** — a bound phone number whose first message from the workspace's WhatsApp Connection was delivered. A delivery failure flags the number as unverifiable.

- **Consent** — a teammate's agreement to be messaged on WhatsApp by their workspace. Preferred form: the teammate's own in-product checkbox. Fallback: admin attestation, acceptable only for workspace members. Revoked by the STOP keyword or the per-user toggle.

- **STOP** — an inbound message consisting solely of "stop" (any case). Its effect is immediate, global consent revocation for the sender's Phone Binding.

- **Reminder** — a scheduled message about a task's due date, either from the due-date sweep (defaults: 24h before due, and at due time) or set explicitly by a user or agent for a chosen moment.

- **Task Notification** — a message announcing a task event: assignment (sent immediately) or approaching due dates (sent as a daily digest). Task events are assignment and due-date; tasks carry assignees, not mentions.

- **WhatsApp Agent** — the single agent a workspace designates to answer inbound WhatsApp chats. All teammates' inbound messages on the workspace's connection reach this agent.

- **Re-opener** — a utility-template message that restarts a chat after 24 hours of teammate silence. Capped: at most one per 24 hours, stopping after a fixed number of attempts.
