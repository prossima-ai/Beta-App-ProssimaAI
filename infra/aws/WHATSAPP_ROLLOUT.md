# WhatsApp rollout — what flips, in which order (ticket #463)

The code for Phase 1 (notifications) and Phase 2 (two-way chat, #473) is in
the repository. **None of it is live yet.** This document is the operator's
sequence: four switches have to be on, in this order, before a workspace can
use WhatsApp.

| Switch | Who | Where it is described |
|---|---|---|
| 1. The six WhatsApp keys in the live secrets | operator | "WhatsApp Cloud API keys" in [`README.md`](./README.md) |
| 2. The task definitions that inject them, rolled | operator | same section |
| 3. The Meta app: business number, webhook, Embedded Signup | operator | ticket #431 (the Meta setup wizard) |
| 4. Per workspace: the flag, the connection, the bindings | workspace admin | "Per workspace", below |

Switches 1 and 2 are a pair and their order is not optional: the keys are
`REQUIRED`, so a task definition applied before the keys are staged leaves
every new `front-api` and `connectors` task failing at secret resolution.

## Before you start

- [ ] The WhatsApp PRs are merged and deployed: #465, #466, #470, #471,
      #472 (Phase 1) and #473 (Phase 2).
- [x] The WhatsApp audit schemas are registered in the **production**
      WorkOS environment — eight actions, by name (**DONE 2026-11-26**: all
      eight at v1, matching the committed version map). For a future run:
      ```bash
      cd front
      set -a; source /home/dust/dust/.env.aws-prod-d2.local; set +a
      WORKOS_API_HOSTNAME=api.workos.com \
      npx tsx admin/register_audit_log_schemas.ts --execute \
        whatsapp_connection.agent_designated whatsapp_connection.created \
        whatsapp_connection.disconnected whatsapp_phone_binding.created \
        whatsapp_phone_binding.consent_granted whatsapp_phone_binding.consent_revoked \
        whatsapp_phone_binding.removed whatsapp_phone_binding.updated_number
      ```
      `WORKOS_API_HOSTNAME` is REQUIRED for local runs: without it the
      config default sends the SDK to the app's own domain, which answers
      HTML, and the SDK crashes with the cryptic
      `Cannot read properties of null (reading 'object')` after every
      action. The ECS tasks are unaffected — they set
      `WORKOS_API_HOSTNAME=api.workos.com` as plain env. Re-registering an
      identical schema is idempotent (same version, same created_at). An audit event emitted before
      its schema exists fails validation and that record is lost — nothing
      else breaks, which is why it is easy to miss. The version map carries
      `1` for each action.
- [ ] `UDAY_MANAGED_ELEVENLABS_API_KEY` is set in the live front secret if
      voice notes should work. Without it (or with voice transcription
      turned off for the workspace) a voice note is refused with "please
      type your message instead".

## Switch 1 — stage the keys

Follow "Staging order" in the README section. Short form:

```bash
install -m 600 .env.aws-prod-whatsapp.local.example .env.aws-prod-whatsapp.local
# fill the four values (see the comments in the file)
./scripts/populate_d2_secrets.sh --dry-run    # check the front + connectors manifests
./scripts/populate_d2_secrets.sh              # rewrites every family: all operator files must be present
bash scripts/check_d2_secret_contract.sh      # offline; both directions
```

| Value | Where it comes from |
|---|---|
| `WHATSAPP_META_APP_ID` | the Meta app → App ID |
| `WHATSAPP_META_APP_SECRET` | the same app → App settings → Basic → App secret |
| `WHATSAPP_META_CONFIG_ID` | Business settings → WhatsApp account setup → the Embedded Signup config's ID |
| `WHATSAPP_VERIFY_TOKEN` | ours: `openssl rand -hex 24`. The same string goes into Meta's webhook configuration |

The populate script writes the app secret into two payload keys (front's
`WHATSAPP_META_APP_SECRET`, connectors' `WHATSAPP_APP_SECRET`) from the one
line, so the two services cannot end up on different apps.

## Switch 2 — apply and roll

1. Apply the `front_api` and `connectors` task definitions (a targeted,
   saved-plan apply of `aws_ecs_task_definition.front_api` and
   `aws_ecs_task_definition.connectors`).
2. Roll **`connectors` and `front-workers` before `front-api`**. The ingest
   path in front-api starts a Temporal workflow type that an older
   front-workers does not know (two-way chat).
3. Verify: both services stable, `/api/healthz` 200, no alarms, and the two
   task definitions show the five new `valueFrom` entries:
   ```bash
   aws ecs describe-task-definition --task-definition prossima-prod-front-api \
     --query 'taskDefinition.containerDefinitions[].secrets[?contains(name, `WHATSAPP`)].name'
   aws ecs describe-task-definition --task-definition prossima-prod-connectors \
     --query 'taskDefinition.containerDefinitions[].secrets[?contains(name, `WHATSAPP`)].name'
   ```

## Switch 3 — the Meta app (ticket #431)

Done in Meta's dashboards, with the values the wizard collects:

- A Meta app with the WhatsApp product, a WhatsApp Business Account and a
  business number that has passed Meta's verification.
- **Embedded Signup** configured on that app — this is what
  `WHATSAPP_META_CONFIG_ID` refers to. Without it the in-product "Connect
  WhatsApp" flow reports WhatsApp as not configured.
- **The webhook**, pointing at the connectors service:
  `https://connectors.prossimatech.com/webhooks/<webhook_secret>/whatsapp_bot`
  — the GET handshake is answered only when the verify token matches
  `WHATSAPP_VERIFY_TOKEN`; every POST is checked against the HMAC computed
  with `WHATSAPP_APP_SECRET`.
- **The app subscribed to the webhook's `messages` field.** A verified
  callback address alone receives nothing: the live probe showed events
  arriving only after the app was subscribed (`/{waba-id}/subscribed_apps`).
- The access token: a system-user token on the Business Account, exchanged
  by the connect flow — it never lives in Terraform or a secret file.

The wizard that walks through this and records the evidence is
operator-held (ticket #431); this document does not replace it.

## Switch 4 — per workspace

A workspace admin, in this order:

1. **Turn the flag on.** The workspace feature flag `whatsapp_integration`
   is off by default; it gates the settings card, every send and every
   inbound turn. Turn it on from the workspace's Labs page.
2. **Connect the number.** Settings → Integrations → WhatsApp → Connect.
   The connect flow creates the standard template catalog on the number —
   twelve entries once #473 is deployed (six names in two languages, `en`
   and `hi`, including `chat_reopener`). A number connected before #473
   lacks `chat_reopener` until the catalog is re-provisioned: reconnect it.
3. **Wait for Meta to approve the templates.** A send that names a template
   Meta has not approved fails with a typed `template_issue`; nothing is
   retried silently.
4. **Add phone bindings.** Settings → Integrations → WhatsApp → the
   bindings card: one per teammate who should receive notifications and
   chat. The admin confirms each teammate has opted in; the first message
   to a number verifies it.
5. **Choose the WhatsApp Agent** (two-way chat). Settings → Integrations →
   WhatsApp → "WhatsApp Agent": the one agent that answers every
   teammate's messages. Left unset, the workspace default agent answers,
   then the global default. An agent in a restricted space answers only for
   members of that space; other teammates fall back to the default agent.

## Pilot evidence to record (with the wamids)

Each line of the send ledger carries Meta's message id; it is the proof a
send was accepted. Record it for each scenario, on the dev-mode test number:

Phase 1 (one-way):

- [ ] **Assignment ping** — assign a task to a bound teammate: the
      `task_assigned` template arrives.
- [ ] **Due-soon digest** — a task due the next working day: the
      `task_digest` template arrives.
- [ ] **24-hour and at-due reminders** — a task with a reminder: one
      message 24 hours before, one at the due time.
- [ ] **Quiet hours hold** — a reminder that falls due between 21:00 and
      08:00 IST is held and arrives at 08:00.
- [ ] **Cap refusal** — the monthly cap is a global value (default 1 000
      per workspace per IST month) with no per-workspace override. To see a
      refusal without sending a thousand messages, set
      `WHATSAPP_MONTHLY_SEND_CAP` as plain env on **all** front containers
      for the pilot window (front-api, front-workers, front-migrate — the
      same value on each, or the cap gate disagrees between services), then
      remove it. A refused send is skipped with reason `cap_exhausted` and
      logged; the teammate is told nothing.

Phase 2 (two-way chat, after #473 is deployed):

- [ ] A bound teammate sends a text: the read receipt and typing indicator
      appear, then the reply.
- [ ] A photo and a document: both answered.
- [ ] A voice note: answered from its transcript — or refused with "please
      type" when transcription is off (see "Before you start").
- [ ] A quick-reply button tap on an answer: the tap comes back as a new
      message.
- [ ] Reply after 24 hours of silence: the `chat_reopener` template arrives
      instead of a free-form message, at most once per 24 hours, twice at
      most until the teammate replies.
- [ ] An unbound number sends a message: silence (check the log line
      "WhatsApp inbound not routed — silent (no reply)" with reason
      `no_binding`).
- [ ] A bound teammate sends `STOP`: consent is revoked; nothing further is
      sent to that number.

## Rolling back

- **Stop everything for one workspace:** turn `whatsapp_integration` off
  (Labs). The settings card disappears, no send goes out, no inbound is
  answered. Nothing is deleted.
- **Stop one teammate:** remove their phone binding (Settings → Integrations
  → WhatsApp). They can also text `STOP` themselves.
- **Detach the number:** Disconnect on the WhatsApp card. The connection row
  is kept (soft delete); reconnecting carries the WhatsApp Agent over.
- **The task-definition references stay** once applied. That is fine while
  the keys are in the secret; removing the references again is a Terraform
  change.

## Related

- Deploy-path contract and the key table: "WhatsApp Cloud API keys" in
  [`README.md`](./README.md).
- Spec #456; tickets #457–#463; Meta setup #431; team briefing #433.
- Change reports under `change-reports/` (`whatsapp-…`).
