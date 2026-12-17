# ---------------------------------------------------------------------------
# ECR — one repo per service image. Phase B4's build-aws.yml pushes here;
# Phase D's ECS tasks pull from here through the NAT gateway (the ecr.dkr VPC
# endpoint was removed 2026-12-01, cost-400; the S3 layer-download leg of a
# pull rides the free S3 gateway endpoint).
#
# 9 components: front-api, front-workers (both built from front.Dockerfile,
# different targets), core, connectors, oauth, egress-proxy, litellm, tika,
# web-session. (The datadog-agent DBM image left with the Datadog removal,
# #389.)
# ---------------------------------------------------------------------------

locals {
  # The Uday repo convention groups all images under a `uday/` namespace.
  # Names are stable so the GHA workflow (B4) and ECS task defs (D2) can
  # reference them by string without drift.
  ecr_repositories = [
    "uday/front-api",
    "uday/front-workers",
    "uday/core",
    "uday/connectors",
    "uday/oauth",
    "uday/egress-proxy",
    "uday/litellm",
    "uday/tika",
    "uday/web-session",
    # Frame renderer (#549) - viz Next.js app served under /viz on the api host.
    "uday/viz",
    # LEGACY COMPAT (rebrand cutover — remove in UDAY_REBRAND_CUTOVER.md
    # step 9): live pre-rebrand task defs pull dust/* repos; keep them in TF
    # so the in-place rename cannot destroy repos running services still
    # pull from. Retire after every service rolls onto uday/* images.
    "dust/front-api",
    "dust/front-workers",
    "dust/core",
    "dust/connectors",
    "dust/oauth",
    "dust/egress-proxy",
    "dust/litellm",
    "dust/tika",
    "dust/web-session",
  ]
}

resource "aws_ecr_repository" "main" {
  for_each = toset(local.ecr_repositories)

  name = each.value
  # All tags immutable except the rolling `latest*` family (re-pushed each
  # main build): `latest` (amd64, kept as the per-service rollback target
  # after the cost-400 phase 3b ARM64 flip) and `latest-arm64`. Requires AWS
  # provider v6 (IMMUTABLE_WITH_EXCLUSION, added Jul 2025).
  image_tag_mutability = "IMMUTABLE_WITH_EXCLUSION"
  force_delete         = false # never silently drop prod images; operator deletes explicitly.

  # Only the `latest*` rolling tags are overwritable; every SHA/semver tag is
  # tamper-proof. The wildcard matters: with an exact `latest` filter,
  # `latest-arm64` would be immutable and build-aws.yml's arm64 roll would
  # fail with ImageTagAlreadyExistsException on the second main push (its
  # tolerance grep only covers ImageAlreadyExistsException, the
  # identical-image re-tag) — freezing every flipped service at the merge
  # digest. Nothing else in the tag vocabulary starts with `latest` (SHAs
  # are hex, semvers are v-prefixed), so `latest*` opens exactly the two
  # rolling tags and no tamper-proof surface.
  image_tag_mutability_exclusion_filter {
    filter      = "latest*"
    filter_type = "WILDCARD"
  }

  # NOTE (AWS provider v6): the per-repo `image_scanning { scan_on_push }` block
  # was removed. Scan-on-push is now configured account-wide via
  # aws_ecr_registry_scanning_configuration below, which is the v6 idiom and
  # lets one rule cover every repo.

  # SSE-KMS with the foundation key. (ECR also offers AES256 default; we use the
  # CMK so the Phase F cost-allocation + key-rotation story is uniform.)
  encryption_configuration {
    encryption_type = "KMS"
    kms_key         = aws_kms_key.foundation.arn
  }

  tags = merge(local.common_tags, {
    Name = each.value
  })
}

# Account-level scan-on-push (AWS provider v6 idiom — replaces the removed
# per-repo `image_scanning` block). The v6 resource only accepts
# filter_type="WILDCARD", so we match every repo under the `uday/*` namespace
# (every service repo + sbx-bedrock live there) with one rule. Cheap
# security signal surfaced in Phase F.
#
# BASIC, not ENHANCED (#269, Oct 2026): ENHANCED bills per-image Inspector
# scans (~$29-79/mo measured) to deep-scan layers that the lifecycle policy
# deletes within days. BASIC keeps OS-level scan-on-push findings at no
# additional charge. Flip back to ENHANCED if/when images ship to customers
# or a compliance regime demands deep CVE coverage.
resource "aws_ecr_registry_scanning_configuration" "main" {
  scan_type = "BASIC"

  rule {
    scan_frequency = "SCAN_ON_PUSH"

    repository_filter {
      filter      = "uday/*"
      filter_type = "WILDCARD"
    }

    # LEGACY COMPAT (rebrand cutover — remove with the dust/* repos above).
    repository_filter {
      filter      = "dust/*"
      filter_type = "WILDCARD"
    }
  }
}

# Lifecycle policy, three rules in priority order:
#   1. KEEP — images tagged keep-running-* are never expired (the #249 fix).
#   2. Expire untagged images older than 7 days.
#   3. Keep the 8 most recent images (any tag). `latest` is re-pushed every
#      main build so it is always under this floor.
# 30 -> 8 (#309, Oct 2026): 11 repos x 30 fat images = 117GB of ECR storage
# for images nothing ever pulls again. ECS still pins a digest at task-def
# registration (#249 class: a lifecycle-pruned blob = CannotPull on the next
# launch), so any revision that must outlive a few pushes rides rule 1:
# push a keep-running-<tag> of the digest BEFORE registering it. Without
# that tag the pin is covered only by rule 3's floor — ~8 pushes (~2 days
# at deploy cadence) of coverage, then the #249 outage class re-arms.
locals {
  ecr_lifecycle_policy = jsonencode({
    rules = [
      {
        # The #249 guard (live since 2026-11-26 on the front pair): images
        # tagged keep-running-* are never expired, so the digest a registered
        # task def pins always stays pullable no matter how many pushes land.
        # Push a keep-running-<tag> before registering a long-lived revision.
        rulePriority = 1
        description  = "KEEP: keep-running-* images are never expired (guards the digest a live service runs on, #249 class; added 2026-11-26)"
        selection = {
          tagStatus     = "tagged"
          tagPrefixList = ["keep-running-"]
          countType     = "imageCountMoreThan"
          countNumber   = 1000
        }
        action = {
          type = "expire"
        }
      },
      {
        rulePriority = 2
        description  = "Expire untagged images older than 7 days."
        selection = {
          tagStatus   = "untagged"
          countType   = "sinceImagePushed"
          countUnit   = "days"
          countNumber = 7
        }
        action = {
          type = "expire"
        }
      },
      {
        # tagStatus="any" + tagPrefixList is mutually exclusive — AWS rejects it
        # on apply. A true catch-all on image count gives the 8-image floor
        # regardless of tag shape (semver, `sha-…`, or bare SHA).
        rulePriority = 3
        description  = "Keep the 8 most recent images (any tag)."
        selection = {
          tagStatus   = "any"
          countType   = "imageCountMoreThan"
          countNumber = 8
        }
        action = {
          type = "expire"
        }
      },
    ]
  })
}

resource "aws_ecr_lifecycle_policy" "main" {
  for_each = toset(local.ecr_repositories)

  repository = aws_ecr_repository.main[each.key].name
  policy     = local.ecr_lifecycle_policy
}

# ---------------------------------------------------------------------------
# GitHub OIDC — lets GHA assume an IAM role with no long-lived keys (B4 uses
# this via aws-actions/configure-aws-credentials).
#
# One IAM role per workflow that needs to push images. The trust policy is
# scoped to THIS repo + the workflow file name, so a stolen token from another
# repo or workflow cannot push to our ECR.
# ---------------------------------------------------------------------------

# GitHub OIDC provider — managed here so the module is self-contained (B3's
# DoD: a test push from GHA succeeds end-to-end). AWS provider v6 no longer
# requires a thumbprint_list for GitHub (the API validates the signing cert
# chain directly), which removes the thumbprint-rotation drift that previously
# made this risky to manage in Terraform. `getClientID` is the GitHub audience.
resource "aws_iam_openid_connect_provider" "github" {
  url             = "https://token.actions.githubusercontent.com"
  client_id_list  = ["sts.amazonaws.com"]
  thumbprint_list = ["6938fd4d98bab03faadb97b34396831e3780aea1"] # GitHub's stable root thumbprint; v6 also validates the chain.

  tags = merge(local.common_tags, {
    Name = "${local.name_prefix}-github-oidc"
  })
}

locals {
  # job_workflow_ref uses owner/repo names (classic format), not IDs.
  github_repo = var.github_repo

  # Trust subject must byte-match the LIVE token this repo emits (captured
  # 2026-08-17 via the throwaway claims-diagnostic workflow, run 32035786079):
  #   repo:prossima-ai@218339806/Beta-App-ProssimaAI@1318210564:ref:refs/heads/main
  # GitHub's immutable-ID format interleaves login@id for BOTH owner and repo —
  # not the bare repo:<owner_id>@<repo_id> form first assumed here, which made
  # the role unassumable (sts NotAuthorized on every component build). The
  # slugs are part of the emitted subject, so an owner/repo rename still breaks
  # trust — unavoidable; GitHub includes both and AWS StringEquals the whole.
  github_repo_parts = split("/", var.github_repo)
  github_oidc_sub   = "repo:${local.github_repo_parts[0]}@${var.github_owner_id}/${local.github_repo_parts[1]}@${var.github_repo_id}:ref:refs/heads/main"

  # job_workflow_ref is the reusable-workflow path; pinning it means only
  # build-aws.yml can assume this role, not any other workflow on main. The
  # claim is present natively in GitHub's OIDC token (verified in the same
  # live capture) — no subject-template configuration required.
  github_job_workflow_ref = "${var.github_repo}/.github/workflows/build-aws.yml@refs/heads/main"

  # Map workflow filename → {repos, job_workflow_ref}. One role per workflow
  # keeps blast radius tight (a frontend build cannot overwrite the core image).
  github_workflows = {
    "build-aws.yml" = {
      repos            = [for r in local.ecr_repositories : aws_ecr_repository.main[r].arn]
      job_workflow_ref = local.github_job_workflow_ref
    }
  }
}

# One IAM role per workflow. The role name encodes the workflow for readability.
resource "aws_iam_role" "gha_build" {
  for_each = local.github_workflows

  name = "${local.name_prefix}-gha-${trimsuffix(each.key, ".yml")}"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Principal = {
        Federated = aws_iam_openid_connect_provider.github.arn
      }
      Action = "sts:AssumeRoleWithWebIdentity"
      Condition = {
        StringEquals = {
          "token.actions.githubusercontent.com:aud" = "sts.amazonaws.com"
          # Exact match on the immutable-ID subject (repo + main ref). Exact,
          # not StringLike, so no wildcard drift.
          "token.actions.githubusercontent.com:sub" = local.github_oidc_sub
        }
        StringLike = {
          # job_workflow_ref is only present if the repo's OIDC subject template
          # includes it (operator step in README). With it, only build-aws.yml
          # can assume this role — not any other workflow on main.
          "token.actions.githubusercontent.com:job_workflow_ref" = each.value.job_workflow_ref
        }
      }
    }]
  })

  tags = merge(local.common_tags, {
    Name = "${local.name_prefix}-gha-${trimsuffix(each.key, ".yml")}"
  })
}

# Inline policy granting each role ECR push rights scoped to its repos only.
# ecr:GetAuthorizationToken is account-wide (required to log in at all); the
# image-level actions are scoped by resource ARN.
resource "aws_iam_role_policy" "gha_build_push" {
  for_each = local.github_workflows

  name = "${local.name_prefix}-gha-${trimsuffix(each.key, ".yml")}-push"
  role = aws_iam_role.gha_build[each.key].id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid    = "GetAuthorizationToken"
        Effect = "Allow"
        Action = [
          "ecr:GetAuthorizationToken",
        ]
        Resource = "*" # token endpoint is not resource-scoped
      },
      {
        Sid    = "PushImages"
        Effect = "Allow"
        Action = [
          "ecr:BatchCheckLayerAvailability",
          "ecr:CompleteLayerUpload",
          "ecr:InitiateLayerUpload",
          "ecr:PutImage",
          "ecr:UploadLayerPart",
          "ecr:GetDownloadUrlForLayer",
          "ecr:BatchGetImage",
          "ecr:DescribeImages",
          "ecr:DescribeRepositories",
          "ecr:ListImages",
          "ecr:StartLifecyclePolicyPreview",
        ]
        Resource = each.value.repos # only this workflow's repos
      },
      # No kms:Decrypt grant: ECR SSE-KMS uses ECR's own internal KMS grants,
      # so the push principal needs no direct decrypt on the shared foundation
      # key (which also protects CloudTrail — keeping it least-privilege).
    ]
  })
}

# ---------------------------------------------------------------------------
# Build-config bucket (B4 follow-up, 2026-08-18) — MODEL_CONFIG_BUCKET.
#
# build-aws.yml's front-api/front-workers jobs fetch the custom-model config
# at build time (fail-closed: `aws s3 cp s3://$MODEL_CONFIG_BUCKET/model-configs/
# custom.json` + `test -s`). The repo variable carries this bucket's name.
#
# Deliberately NOT one of the C6 app buckets (GCP parity would point at
# private-uploads): those are SSE-KMS under the foundation CMK, and granting
# the GHA build role kms:Decrypt on that key was explicitly declined (it also
# protects CloudTrail — see the comment above). This bucket is SSE-S3 (AES256)
# so the read grant below is complete on its own.
#
# Recreatable (the object is a trivially re-uploadable config), so no
# prevent_destroy; versioning stays ON as cheap config history once real
# custom models land (today the object is {"version":1,"models":[]} — the
# fetch script's empty-array path = zero custom models, by design).
resource "aws_s3_bucket" "model_config" {
  bucket = "${local.name_prefix}-model-config-${data.aws_caller_identity.current.account_id}"

  tags = merge(local.common_tags, {
    Name  = "${local.name_prefix}-model-config"
    Phase = "B"
  })
}

resource "aws_s3_bucket_public_access_block" "model_config" {
  bucket = aws_s3_bucket.model_config.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_versioning" "model_config" {
  bucket = aws_s3_bucket.model_config.id

  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "model_config" {
  bucket = aws_s3_bucket.model_config.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

# TLS-only, mirroring the C6 bucket-policy convention.
resource "aws_s3_bucket_policy" "model_config_tls_only" {
  bucket = aws_s3_bucket.model_config.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid       = "DenyInsecureTransport"
        Effect    = "Deny"
        Principal = "*"
        Action    = "s3:*"
        Resource = [
          aws_s3_bucket.model_config.arn,
          "${aws_s3_bucket.model_config.arn}/*",
        ]
        Condition = {
          Bool = {
            "aws:SecureTransport" = "false"
          }
        }
      },
    ]
  })
}

# The one grant the build needs: read the config prefix, nothing else. The
# role itself (aws_iam_role.gha_build["build-aws.yml"]) stays ECR-only apart
# from this. GetObject also covers HeadObject (aws s3 cp probes with HEAD);
# a missing object fails the fail-closed step either way (403/404 — both red).
resource "aws_iam_role_policy" "gha_model_config_read" {
  name = "${local.name_prefix}-gha-build-aws-model-config-read"
  role = aws_iam_role.gha_build["build-aws.yml"].id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid    = "ReadModelConfigPrefix"
        Effect = "Allow"
        Action = ["s3:GetObject"]
        Resource = [
          "${aws_s3_bucket.model_config.arn}/model-configs/*",
        ]
      },
    ]
  })
}

# ---------------------------------------------------------------------------
# Sandbox bedrock image repo (E4, #24) — the dual-tool image (gcsfuse +
# Mountpoint-for-S3) E2B templates are built from, pulled via fromAWSRegistry.
#
# Deliberately NOT in local.ecr_repositories: that list feeds the
# build-aws.yml GHA push role, and the service-CI workflow must not gain
# push rights on the sandbox image. Today the image is built and pushed
# host-side (operator-gated, the E0-proven path); repointing
# sandbox-bedrock-release.yml at this repo via its own WIF role is a
# recorded fast-follow. Conventions mirror the service repos above:
# immutable tags except the rolling `latest`, SSE-KMS under the foundation
# key, shared lifecycle policy. The account-level uday/* scan filter covers
# it automatically.
# ---------------------------------------------------------------------------
resource "aws_ecr_repository" "sbx_bedrock" {
  name                 = "uday/sbx-bedrock"
  image_tag_mutability = "IMMUTABLE_WITH_EXCLUSION"
  force_delete         = false # never silently drop prod images; operator deletes explicitly.

  image_tag_mutability_exclusion_filter {
    filter      = "latest"
    filter_type = "WILDCARD"
  }

  encryption_configuration {
    encryption_type = "KMS"
    kms_key         = aws_kms_key.foundation.arn
  }

  tags = merge(local.common_tags, {
    Name  = "uday/sbx-bedrock"
    Phase = "E"
  })
}

resource "aws_ecr_lifecycle_policy" "sbx_bedrock" {
  repository = aws_ecr_repository.sbx_bedrock.name
  policy     = local.ecr_lifecycle_policy
}

# ---------------------------------------------------------------------------
# E2B template-builder pull identity (E4, #24). E2B's fromAWSRegistry takes a
# LONG-LIVED accessKeyId/secretAccessKey (no session-token support — E0
# live-verified), so template builds need a dedicated static key. Scope is
# exactly the fromAWSRegistry read surface on the ONE repo above; never a
# broad key, never push. The key material lands in the gitignored operator
# env (.env.aws-prod-sbx-ecr.local) for host-side template builds; rotation
# = replace the aws_iam_access_key resource. No Secrets-Manager plumbing:
# nothing consumes this key from SM (host scripts read the local env file;
# the GHA fast-follow uses WIF, not a key).
# ---------------------------------------------------------------------------
resource "aws_iam_user" "sbx_ecr_pull" {
  name = "${local.name_prefix}-sbx-ecr-pull"

  tags = merge(local.common_tags, {
    Name  = "${local.name_prefix}-sbx-ecr-pull"
    Phase = "E"
  })
}

resource "aws_iam_user_policy" "sbx_ecr_pull" {
  name = "${local.name_prefix}-sbx-ecr-pull"
  user = aws_iam_user.sbx_ecr_pull.name

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid    = "GetAuthorizationToken"
        Effect = "Allow"
        Action = [
          "ecr:GetAuthorizationToken",
        ]
        Resource = "*" # token endpoint is not resource-scoped
      },
      {
        Sid    = "PullSandboxBedrockOnly"
        Effect = "Allow"
        Action = [
          "ecr:BatchGetImage",
          "ecr:GetDownloadUrlForLayer",
          "ecr:BatchCheckLayerAvailability",
        ]
        Resource = [
          aws_ecr_repository.sbx_bedrock.arn,
        ]
      },
    ]
  })
}

# Sensitive: the secret key material lives in TF state (the encrypted S3
# backend) and the operator's gitignored env file. The outputs.tf entries
# give the operator a retrieval path for staging the local env file.
resource "aws_iam_access_key" "sbx_ecr_pull" {
  user = aws_iam_user.sbx_ecr_pull.name
}
