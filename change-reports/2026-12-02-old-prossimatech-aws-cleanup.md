# Change Report — Delete Old AWS `prossimatech.com` Website & Capture Full Snapshot

- **Task:** "Go ahead and do step 1 - 4 and make sure this does not affect anything apart from the old prossimatech.com website only... create a snapshot of the data and save it for any future reference..."
- **Date:** 2026-12-02
- **Branch:** `ws-4/uday-docs-site` (uncommitted working tree; **0 tracked repo files modified**, `+0 / -0` in git tracked diff)
- **Files created (untracked):**
  - `.scratch/old-prossimatech-cleanup-2026-12-02/` (20 snapshot & verification files, 2.4 MB total)
  - `change-reports/2026-12-02-old-prossimatech-aws-cleanup.md` (this report)
- **Live AWS mutations (Account `266735844563`, region `us-east-1` + global Route 53 & IAM):**
  1. Deleted Amplify custom domain association `prossimatech.com` on app `dvj1zawlxggeq` (which also tore down Amplify-managed CloudFront `d2pj3ma4nqcjwo.cloudfront.net` and removed the `prossimatech.com` A ALIAS + `www.prossimatech.com` CNAME from Route 53)
  2. Deleted Amplify app `prossima-web` (`dvj1zawlxggeq`)
  3. Deleted CloudWatch log group `/aws/amplify/dvj1zawlxggeq`, detached & deleted IAM policy `AmplifySSRLoggingPolicy-d6436a85-3703-4443-9da5-27a9c1586db1`, and deleted IAM role `AmplifySSRLoggingRole-d6436a85-3703-4443-9da5-27a9c1586db1`
  4. Deleted remaining 3 non-NS/SOA records and orphaned Route 53 Public Hosted Zone `Z05518538T9X0T41QL8I` (`prossimatech.com.`)

---

## What Was Asked / What Was Done

**Asked:** Diagnose why external sources still surfaced data from the old AWS-hosted `prossimatech.com` website ("Prossima AI — Agent as a Service") after moving `prossimatech.com` to Hostinger ("UDAY"), then permanently tear down Steps 1–4 of the old AWS website without disrupting any live service (`prossimatech.com`, `www.prossimatech.com`, `uday.prossimatech.com`, `tour.prossimatech.com`, `emprise.prossimatech.com`, `staging-emprise.prossimatech.com`, `api.prossimatech.com`) while saving a complete pre-deletion snapshot for future reference.

**Done:** Verified live DNS delegation (exclusively Hostinger `ns1/ns2.dns-parking.com` at `.com` GTLD; zero public DNS conflict), confirmed AWS Amplify app `prossima-web` (`dvj1zawlxggeq`) and orphaned Route 53 zone `Z05518538T9X0T41QL8I` were still live in member account `266735844563`, captured a complete 20-file snapshot of every AWS config + rendered HTML + pre/post checks into `.scratch/old-prossimatech-cleanup-2026-12-02/`, executed Steps 1–4 in dependency order with pre-deletion Hostinger DNS safety assertions, and confirmed every live site remained `200 OK` while the old Amplify and CloudFront endpoints went dead.

---

## Walkthrough

Because this task modified **zero tracked source files** and instead created a local archive snapshot + executed four live AWS infrastructure deletions, each operational step and snapshot group is walked through via the three lenses.

### 1. Pre-deletion snapshot — `.scratch/old-prossimatech-cleanup-2026-12-02/` (20 new untracked files)

Files created:
- Amplify metadata: `amplify-app-dvj1zawlxggeq.json`, `amplify-branches.json`, `amplify-domain-associations.json`, `amplify-jobs-main.json`, `amplify-webhooks.json`, `amplify-backend-environments.json`
- Rendered old-site HTML: `old-site-main-index.html` (2.3 MB), `old-site-about.html` (35 KB)
- CloudWatch logs metadata: `cw-log-group.json`, `cw-log-streams.json`
- IAM metadata & policy document: `iam-role.json`, `iam-role-attached-policies.json`, `iam-role-inline-policies.json`, `iam-policy.json`, `iam-policy-versions.json`, `iam-policy-document.json`
- Route 53 zone & records: `route53-hosted-zone.json`, `route53-record-sets.json`
- Verification logs: `pre-check-baseline.txt`, `post-check-verification.txt`

- **Code / Artifacts:** Raw JSON outputs from AWS CLI `get-*` / `list-*` calls against account `266735844563`, raw HTML downloads from `https://main.dvj1zawlxggeq.amplifyapp.com/` and `/about`, and plain-text HTTP/AWS health tables captured immediately before Step 1 and immediately after Step 4.
- **Logic:** Every AWS deletion below is irreversible once executed. Capturing the full resource configurations, IAM policy JSON, Route 53 record sets, and rendered HTML preserves an exact audit trail and allows reconstruction (or proof of historical configuration for AWS Activate / compliance reviews) without touching git history.
- **Technical:** Stored under `.scratch/` (untracked working scratch, matching prior ops runs like `.scratch/aws-cost/` and `.scratch/uday-hostname/`). No AWS secrets or credentials are included in any snapshot file. Total footprint is 2.4 MB (dominated by `old-site-main-index.html` at 2.3 MB).

### 2. Step 1 — Delete Amplify domain association `prossimatech.com` on `dvj1zawlxggeq`

```bash
aws amplify delete-domain-association \
  --region us-east-1 \
  --app-id dvj1zawlxggeq \
  --domain-name prossimatech.com
```

- **Code / Resource:** Disassociated `prossimatech.com` and `www.prossimatech.com` from Amplify app `dvj1zawlxggeq` (`prossima-web`), tearing down its Amplify-managed CloudFront distribution `d2pj3ma4nqcjwo.cloudfront.net` and Amplify-managed wildcard TLS certificate binding for that app. Amplify also automatically removed the `prossimatech.com.` `A` ALIAS and `www.prossimatech.com.` `CNAME` records from Route 53 zone `Z05518538T9X0T41QL8I`.
- **Logic:** Even though public DNS pointed to Hostinger, `d2pj3ma4nqcjwo.cloudfront.net` was still answering TLS handshakes with a valid `*.prossimatech.com` cert and serving the old "Prossima AI" HTML (`200 OK`) to Certificate Transparency / direct-origin scanners (469 requests over 14 days in Amplify access logs). Deleting the domain association before the app guarantees clean CloudFront and Route 53 detachment.
- **Technical:** Did not touch `emprise-order-tracking-system` (`d2ndx9y6frfc90`) or its separate domain association on `d2dvzopbelvj4a.cloudfront.net`, and did not touch Hostinger DNS (AWS has no write access to Hostinger). Verified via `list-domain-associations` returning `[]` after 20s.

### 3. Step 2 — Delete Amplify app `prossima-web` (`dvj1zawlxggeq`)

```bash
aws amplify delete-app --region us-east-1 --app-id dvj1zawlxggeq
```

- **Code / Resource:** Permanently deleted the Amplify app (`dvj1zawlxggeq`), its `main` production branch (`PRODUCTION`, last deployed `2025-11-29`), its default hosting endpoint `main.dvj1zawlxggeq.amplifyapp.com`, and its GitHub auto-build linkage to `prossima-ai/prossima-web`.
- **Logic:** Eliminates the last live AWS origin serving the old "Prossima AI / Agent as a Service" website content.
- **Technical:** Verified immediately via `aws amplify get-app` returning `NotFoundException`. Live HTTPS probe to `https://main.dvj1zawlxggeq.amplifyapp.com/` subsequently failed TLS handshake (`SSLV3_ALERT_HANDSHAKE_FAILURE`), confirming teardown. Note: the underlying private GitHub repository `prossima-ai/prossima-web` is unaffected and still holds the source code.

### 4. Step 3 — Delete leftover CloudWatch log group and IAM role/policy

```bash
aws logs delete-log-group --region us-east-1 --log-group-name /aws/amplify/dvj1zawlxggeq
aws iam detach-role-policy \
  --role-name AmplifySSRLoggingRole-d6436a85-3703-4443-9da5-27a9c1586db1 \
  --policy-arn arn:aws:iam::266735844563:policy/service-role/AmplifySSRLoggingPolicy-d6436a85-3703-4443-9da5-27a9c1586db1
aws iam delete-role --role-name AmplifySSRLoggingRole-d6436a85-3703-4443-9da5-27a9c1586db1
aws iam delete-policy \
  --policy-arn arn:aws:iam::266735844563:policy/service-role/AmplifySSRLoggingPolicy-d6436a85-3703-4443-9da5-27a9c1586db1
```

- **Code / Resource:** Removed the Amplify SSR log group `/aws/amplify/dvj1zawlxggeq`, detached and deleted the single-use customer-managed policy `AmplifySSRLoggingPolicy-d6436a85-...`, and deleted the service role `AmplifySSRLoggingRole-d6436a85-...`.
- **Logic:** `delete-app` does not automatically delete the IAM service role/policy or CloudWatch log group Amplify created at app provisioning (`2025-08-21`). Pre-deletion inspection confirmed `emprise-order-tracking-system` (`d2ndx9y6frfc90`) has `iamServiceRoleArn: null`, proving this role/policy pair was exclusive to `prossima-web`.
- **Technical:** Checked for non-default policy versions before `delete-policy` (none existed). Two other older `AmplifySSRLoggingRole-*` roles from `2025-08-11` were left untouched because they did not belong to `dvj1zawlxggeq`.

### 5. Step 4 — Delete orphaned Route 53 Hosted Zone `Z05518538T9X0T41QL8I` (`prossimatech.com.`)

Deleted the 3 remaining non-NS/SOA records (`_ed430784723f5798d69cd8f29f90b0ae.prossimatech.com.`, `emprise.prossimatech.com.`, `staging-emprise.prossimatech.com.`, change ID `/change/C07568103L6DQN4AOZB5N`, waited for `INSYNC`), then executed `aws route53 delete-hosted-zone --id Z05518538T9X0T41QL8I` (change ID `/change/C01101182HX0NXTNKAMZ3`).

- **Code / Resource:** Emptied and deleted the undelegated Public Hosted Zone (`PrivateZone: false`) originally created by Amplify (`CallerReference: amplify-request-1755769584293`).
- **Logic:** Public `.com` GTLD (`a.gtld-servers.net`) and Verisign RDAP delegate `prossimatech.com` exclusively to Hostinger (`ns1/ns2.dns-parking.com`). Before removing any record, a direct UDP DNS query to `ns1.dns-parking.com` asserted that all 3 CNAMEs (`emprise`, `staging-emprise`, and the ACM validation CNAME `_ed430784...`) are authoritatively served by Hostinger.
- **Technical:** Eliminates $0.50/mo hosted zone cost and removes the misleading stale AWS DNS zone from account `266735844563`. Public DNS resolution for every `*.prossimatech.com` hostname is completely unaffected; internal VPC resolution is unaffected because `Z05518538T9X0T41QL8I` was a Public Hosted Zone (never consulted by VPC Resolver without public delegation).

---

## Architecture Impact

Only the dead legacy hosting branch in AWS account `266735844563` was removed. Production hosting on Hostinger (`prossimatech.com`, `www.prossimatech.com`, `uday.prossimatech.com`), AWS prod account `372303522230` (`api.prossimatech.com`, `assets.prossimatech.com`), and the two active services in account `266735844563` (`tour.prossimatech.com` on CloudFront `E10WNZJKQ1G7NU` + `emprise`/`staging-emprise.prossimatech.com` on Amplify `d2ndx9y6frfc90`) remain untouched.

### Before

```mermaid
flowchart TB
  GTLD[".com Registry<br/>NS: ns1/ns2.dns-parking.com"] --> Hostinger["Hostinger DNS"]
  Hostinger -->|"prossimatech.com / www"| HCDN["Hostinger hcdn<br/>UDAY Marketing Site"]
  Hostinger -->|"uday.prossimatech.com"| HApp["Hostinger hcdn<br/>UDAY Web App"]
  Hostinger -->|"tour.prossimatech.com"| CFTour["CloudFront E10WNZJKQ1G7NU<br/>s3://uday-web-266735844563/tour"]
  Hostinger -->|"emprise / staging-emprise"| AmpEmp["Amplify d2ndx9y6frfc90<br/>d2dvzopbelvj4a.cloudfront.net"]
  Hostinger -->|"api.prossimatech.com"| ALB["Prod ALB (acct 372303522230)"]

  OrphanR53["Orphaned Route 53 Zone<br/>Z05518538T9X0T41QL8I<br/>(undelegated)"] -.->|"stale A/CNAME"| CFOld["Amplify CF d2pj3ma4nqcjwo<br/>valid *.prossimatech.com TLS"]
  Scanners["Direct/CT Scanners"] --> CFOld
  CFOld --> AmpOld["Amplify dvj1zawlxggeq<br/>prossima-web (OLD Prossima AI)"]
  AmpOld --> LogsOld["CW /aws/amplify/dvj1zawlxggeq<br/>+ IAM Role/Policy d6436a85"]
```

### After

```mermaid
flowchart TB
  GTLD[".com Registry<br/>NS: ns1/ns2.dns-parking.com"] --> Hostinger["Hostinger DNS"]
  Hostinger -->|"prossimatech.com / www"| HCDN["Hostinger hcdn<br/>UDAY Marketing Site"]
  Hostinger -->|"uday.prossimatech.com"| HApp["Hostinger hcdn<br/>UDAY Web App"]
  Hostinger -->|"tour.prossimatech.com"| CFTour["CloudFront E10WNZJKQ1G7NU<br/>s3://uday-web-266735844563/tour"]
  Hostinger -->|"emprise / staging-emprise"| AmpEmp["Amplify d2ndx9y6frfc90<br/>d2dvzopbelvj4a.cloudfront.net"]
  Hostinger -->|"api.prossimatech.com"| ALB["Prod ALB (acct 372303522230)"]
```

---

## Pros and Cons

| Pros | Cons |
|---|---|
| **Old site fully dead on AWS:** `d2pj3ma4nqcjwo.cloudfront.net` (NXDOMAIN) and `main.dvj1zawlxggeq.amplifyapp.com` (TLS failure) can no longer serve the outdated "Prossima AI / Agent as a Service" story to crawlers, scanners, or reviewers. | **Irreversible in AWS without re-provisioning:** Re-creating the Amplify app would require reconnecting `prossima-ai/prossima-web` and re-verifying custom domains (mitigated by the full JSON/HTML snapshot in `.scratch/old-prossimatech-cleanup-2026-12-02/`). |
| **Zero blast radius on live services:** Verified pre- and post-deletion that all 7 live endpoints (`prossimatech.com`, `www`, `uday`, `tour`, `emprise`, `staging-emprise`, `api/healthz`) remained `200 OK` and `emprise` + `tour` AWS resources were untouched. | **External caches still expire asynchronously:** Deleting AWS stops new fetches of the old site, but Google, Bing, and AI indexes still require cache refresh / re-crawling before old snippets fully disappear. |
| **Cleaner AWS account hygiene:** Removes orphaned Route 53 zone ($0.50/mo), unused IAM role/policy, and unused CloudWatch log group in account `266735844563`. | **Optional Step 5 leftovers intentionally retained:** CloudFront `E1TUFQJFW2914I` (`d34mzthnktnmsq.cloudfront.net`, older staging copy of the newer UDAY site), unused ACM cert `c09e2136-...` (`assets.prossimatech.com`), and S3 bucket `assets.prossimatech.com` remain in `266735844563` because scope was strictly Steps 1–4. |

---

## Risks & Follow-Ups

1. **External search & AI caches still need active refresh:**
   - Submit `https://prossimatech.com/sitemap.xml` and request re-indexing of `/` in **Google Search Console** and **Bing Webmaster Tools** (Bing feeds ChatGPT/Copilot/DuckDuckGo), and clear stale old paths (`/solutions`, `/about`, `/blogs`, `/contact`, `/login`) via Google's Removals tool.
   - Check Hostinger hPanel CDN/bot-protection rules if you want `GPTBot` (observed returning `HTTP 429` on `hcdn`) allowed through to refresh OpenAI's cached summary.
   - Consider adding a `301` redirect `www.prossimatech.com` → `https://prossimatech.com` in Hostinger `.htaccess` to align with `sitemap.xml` and `og:url`.
2. **GitHub webhook leftover (minor):** After deleting `dvj1zawlxggeq`, check `prossima-ai/prossima-web` **Settings → Webhooks** on GitHub and remove any dead Amplify webhook if AWS did not auto-delete it (repo is already private).
3. **Optional Step 5 AWS leftovers (in `266735844563`):** CloudFront `E1TUFQJFW2914I` (`d34mzthnktnmsq.cloudfront.net` → `uday-web-266735844563/site`), unused ACM cert `c09e2136-6fdd-41cb-9032-53f6e86ae07e` (`assets.prossimatech.com`), two older `AmplifySSRLoggingRole-*` roles from `2025-08-11`, and S3 bucket `assets.prossimatech.com` were intentionally untouched.
4. **AWS Activate credits root cause (separate track):** Check Billing → **Credits** as root on the master account (`372303522230`) to identify the existing credit program covering ~$4,840 since Aug 2026 and align company naming across AWS contacts, LinkedIn, and `prossimatech.com` before re-applying.

---

## Verification

### Pre-deletion baseline (`pre-check-baseline.txt`)
- `https://prossimatech.com/` → `200` (`server=hcdn`, `UDAY — Workspaces for your team and its Agents`)
- `https://www.prossimatech.com/` → `200` (`server=hcdn`, `UDAY — Workspaces for your team and its Agents`)
- `https://uday.prossimatech.com/` → `200` (`server=hcdn`, `Uday`)
- `https://tour.prossimatech.com/` → `200` (`server=AmazonS3`, `Uday — Interactive product tour`)
- `https://emprise.prossimatech.com/` → `200` (`server=AmazonS3`, `Emprise Univora`)
- `https://staging-emprise.prossimatech.com/` → `200` (`server=AmazonS3`, `Emprise Univora`)
- `https://api.prossimatech.com/api/healthz` → `200` (`ok`)
- `https://main.dvj1zawlxggeq.amplifyapp.com/` → `200` (`Prossima AI`)

### Pre-Step-4 Hostinger authoritative DNS assertion (`ns1.dns-parking.com` direct UDP query)
- `emprise.prossimatech.com` CNAME → `d2dvzopbelvj4a.cloudfront.net` (PASS)
- `staging-emprise.prossimatech.com` CNAME → `d2dvzopbelvj4a.cloudfront.net` (PASS)
- `_ed430784723f5798d69cd8f29f90b0ae.prossimatech.com` CNAME → `_27602d4ce3f54f3ff54fb88a35454887.xlfgrmvvlj.acm-validations.aws` (PASS)

### Post-deletion AWS state (`post-check-verification.txt`)
- `aws amplify list-apps --region us-east-1` → only `emprise-order-tracking-system` (`d2ndx9y6frfc90`); `dvj1zawlxggeq` gone (`NotFoundException`)
- `aws amplify list-domain-associations --app-id d2ndx9y6frfc90` → `prossimatech.com` `AVAILABLE`, `emprise` & `staging-emprise` both `verified: true`
- `aws route53 list-hosted-zones` → only `Z0613582MY2LPHY8COGK` (`po-management.local.`, `Private: true`); `Z05518538T9X0T41QL8I` gone
- `aws logs describe-log-groups --log-group-name-prefix /aws/amplify` → `[]`
- `aws iam get-role --role-name AmplifySSRLoggingRole-d6436a85-3703-4443-9da5-27a9c1586db1` → `NoSuchEntity`
- `aws cloudfront get-distribution --id E10WNZJKQ1G7NU` → `Deployed`, `Enabled: true`, `Aliases: ["tour.prossimatech.com"]`
- `aws acm describe-certificate ... f6c26d5d-7c08-4c47-9243-1ca0bc28fc00` → `ISSUED`, still attached to `E10WNZJKQ1G7NU`

### Post-deletion live HTTP verification (`post-check-verification.txt`)
- `[LIVE] 200` `https://prossimatech.com/` (`hcdn`, `UDAY — Workspaces for your team and its Agents`)
- `[LIVE] 200` `https://www.prossimatech.com/` (`hcdn`, `UDAY — Workspaces for your team and its Agents`)
- `[LIVE] 200` `https://uday.prossimatech.com/` (`hcdn`, `Uday`)
- `[LIVE] 200` `https://tour.prossimatech.com/` (`AmazonS3`, `Uday — Interactive product tour`)
- `[LIVE] 200` `https://emprise.prossimatech.com/` (`AmazonS3`, `Emprise Univora`)
- `[LIVE] 200` `https://staging-emprise.prossimatech.com/` (`AmazonS3`, `Emprise Univora`)
- `[LIVE] 200` `https://api.prossimatech.com/api/healthz` (`ok`)
- `[DEAD]` `https://main.dvj1zawlxggeq.amplifyapp.com/` → TLS handshake failure
- `[DEAD]` `https://d2pj3ma4nqcjwo.cloudfront.net/` → NXDOMAIN (`No address associated with hostname`)

### Not run
- GitHub repo `prossima-ai/prossima-web` webhook inspection (private repo; unauthenticated check returned 404 — verify manually in GitHub Settings → Webhooks).
- Google Search Console / Bing Webmaster Tools / Hostinger hPanel dashboard actions (require operator dashboard login).
