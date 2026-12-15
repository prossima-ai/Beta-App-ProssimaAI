# ---------------------------------------------------------------------------
# Phase C5 - Self-hosted Temporal (issue #11): temporalio/auto-setup on ECS,
# with its OWN RDS (a single `temporal` database - RDS creates it at provision
# via db_name; there is NO SQL visibility DB, OpenSearch carries visibility)
# and its OWN OpenSearch domain (advanced-visibility store). Pattern-deps on
# C1 (rds.tf) and C3 (opensearch.tf); NOT shared resources with either.
# BOTH "OWN" STATEMENTS ARE HISTORICAL: visibility is SQL since #274 and the
# databases live on the APP instance since cost-400 Phase 2 - see THE MERGE.
#
# DECISIONS (operator-approved 2026-08-18, D1-D4):
#   D1 - This file creates the ECS CLUSTER (`${local.name_prefix}-ecs`); D2
#        reuses it for the app task definitions (its doc line is amended).
#   D2 - Temporal RDS: db.t4g.small Multi-AZ + 7d backups (PITR).
#   D3 - Temporal OpenSearch: t3.small.search x2 zone-aware 2 AZ, no dedicated
#        masters - same accepted AZ-loss outage posture as the app domain
#        (issue #9 sizing amendment applies in spirit).
#   D4 - PLAINTEXT IN THE VPC: self-hosted Temporal serves plaintext on 7233;
#        app clients opt in explicitly via TEMPORAL_MTLS=off (front +
#        connectors getConnectionOptions; env-check warns at boot). The GO
#        gate's "TLS everywhere" is scoped to internet-facing endpoints; this
#        is the documented exception.
#
# D4-ADJACENT POSTURE (called out so nobody "fixes" it by accident):
#   - The Temporal OpenSearch domain runs WITHOUT fine-grained access control:
#     auto-setup's ES client does not authenticate, so FGAC would break it.
#     Isolation = VPC-only subnets + SG (443 from the temporal task SG only)
#     + the broad es:ESHttp* resource policy below. Same accepted family as
#     the plaintext-7233 decision; harden post-cutover alongside server mTLS.
#   - PG TLS: SUPERSEDED 2026-12-14 (cost-400 Phase 2, see THE MERGE below) -
#     the server now connects with SQL_TLS_ENABLED=true. The old plaintext
#     posture (force_ssl=0 on the temporal RDS parameter group) applied to
#     the retired per-Temporal instance only.
#
# SECRET POSTURE (simpler than C2/C3/C4): the RDS master password is
# RDS-MANAGED (manage_master_user_password) - never in TF state, no TF_VAR.
# ECS injects it from the RDS-managed secret (":password::" field extract)
# via the execution role grant below. D7 later migrates nothing here - this
# secret is already a Secrets Manager object created in C5, per the round-2
# self-contained decision.
#
# ROTATION (PR #75 review; UPDATED 2026-12-14 cost-400 Phase 2): the secret
# watched is now the APP instance's master secret (THE MERGE below) and
# rotates every 30 days (Oct 2026 #308; was the AWS 7-day default - the
# interval is NOT changeable via Terraform, the knob is the secret's
# SecretsManager RotationRules). NOTE (corrects the 2026-10-09 note): a
# `rotate-secret --rotation-rules` call on an RDS-managed secret ROTATES
# IMMEDIATELY (observed live 2026-12-14: new AWSCURRENT at 21:03:55Z, the
# redeploy rule fired in 2 s). ECS resolves `secrets` only at container
# start. Section (7) closes the gap: EventBridge rule on the secret's native
# "Secret Label Updated" (AWSCURRENT) event -> Lambda -> ECS UpdateService
# force_new_deployment. See README "Password rotation & recovery".
#
# THE MERGE (cost-400 Phase 2, 2026-12-14): the two Temporal databases
# (temporal + temporal_visibility, 155 MB) were pg_dump/pg_restore'd from the
# dedicated `prossima-prod-temporal-db` instance onto the APP instance
# (aws_db_instance.primary in rds.tf) - same engine 16.14, same class, same
# parameter settings (verified live before the move). What changed for the
# server, and only this:
#   POSTGRES_SEEDS  temporal instance -> app instance
#   POSTGRES_USER   temporal          -> postgres (the app instance's master;
#                   the password comes from ITS RDS-managed secret, so the
#                   30-day rotation + the (7) redeploy rule still work)
#   SQL_TLS_ENABLED unset             -> true (the app instance refuses
#                   plaintext; variable name verified in the pinned image's
#                   /etc/temporal/config/config_template.yaml)
# BOOT PATH NOTE (cost-400 Phase 2): with POSTGRES_USER != DBNAME the
# auto-setup image no longer hits the "skips createdb when DBNAME ==
# POSTGRES_USER" path - EVERY server boot (incl. the ~12/yr rotation
# redeploys) runs temporal-sql-tool create + schema-ensure for BOTH
# databases, logged in as the APP instance's MASTER user next to app data.
# Verified benign live: it ran at the cutover boot AND at the 2026-12-14
# rotation-redeploy boot (soak stayed green).
# SECURITY POSTURE (accepted 2026-12-14): the temporal task now holds the
# APP instance's MASTER credentials - a compromised temporal container
# reaches every database on the instance, app data included (pre-merge its
# creds only touched its own instance). Accepted for the rotation-mechanics
# simplicity (RDS-managed secret + the (7) redeploy rule keep working with
# zero custom rotation code). Hardening follow-up: a dedicated least-
# privilege `temporal` role on the app instance with grants on the two
# databases only (then POSTGRES_PWD needs its own rotation story).
# The dedicated instance + its parameter group / subnet group / SG below are
# KEPT (stopped) for a soak as the rollback copy; their removal is a separate
# reviewed change (break-glass on prevent_destroy + final snapshot).
# ---------------------------------------------------------------------------

# (1) Security groups. The task SG is the hub: 7233 ingress from the VPC (D2
# tightens to the app task SGs), all egress (image pull via NAT + DNS + DB/ES).
# The DB and OpenSearch SGs accept traffic from the TASK SG only - tighter
# than the C1/C3 vpc_cidr posture because C5 owns both ends.
resource "aws_security_group" "temporal_task" {
  name        = "${local.name_prefix}-temporal-task"
  description = "Inbound Temporal frontend (7233) from the VPC for the ${local.name_prefix} self-hosted Temporal task."
  vpc_id      = aws_vpc.main.id

  ingress {
    description     = "Temporal gRPC frontend from the D2 app tasks (tightened from vpc_cidr in Phase D2)"
    from_port       = 7233
    to_port         = 7233
    protocol        = "tcp"
    security_groups = [aws_security_group.d2_app_task.id]
  }

  # D7 (#155): the temporal readiness canary Lambda probes the HTTP API
  # (grpc-gateway) on the frontend rpc httpPort - 7243 under the docker
  # default config - because DescribeNamespace there is an UNCACHED SQL
  # read (the only surface that fails in the DB-dead-while-RUNNING class).
  # Port reads the D7 single-source local (alarms.tf) so probe endpoint and
  # firewall rule cannot drift. In-place rule ADD only: no task-def change,
  # no roll, no D4 gate.
  ingress {
    description     = "Temporal HTTP API (7243) from the D7 canary Lambda SG"
    from_port       = local.temporal_http_api_port
    to_port         = local.temporal_http_api_port
    protocol        = "tcp"
    security_groups = [aws_security_group.temporal_canary.id]
  }

  egress {
    description = "All egress (Docker Hub pull via NAT, DNS, Postgres, OpenSearch)"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = merge(local.common_tags, {
    Name  = "${local.name_prefix}-temporal-task"
    Phase = "C"
  })
}

# The temporal_db security group (sg-068195ef3160e923a) was destroyed together
# with the dedicated instance - see the removal tombstone below.


# (2) TEMPORAL DB - REMOVED (cost-400 Phase 2 removal, 2026-12-15). THE MERGE
# (2026-12-14) moved `temporal` + `temporal_visibility` onto the app instance
# (aws_db_instance.primary in rds.tf); the dedicated instance
# `prossima-prod-temporal-db` (db.t4g.small, STOPPED since the cutover, zero
# connections, zero workflow runs after it) served nothing and RDS
# auto-restarts stopped instances after 7 days. This change destroyed the
# instance, its subnet group, its parameter group and its security group
# (both guards broken deliberately, reviewed). HOW: the prevent_destroy
# BLOCK was deleted (the guard exists only while the block remains in
# config - there is no false-flip to find in any diff), and
# deletion_protection was flipped off out-of-band immediately before the
# apply; the final snapshot `prossima-prod-temporal-db-final` was taken by the
# destroy itself (the 2026-08-19 manual snapshot squatting on that name was
# deleted first). Snapshots of record - KEEP until the operator says otherwise:
#   - prossima-prod-temporal-db-pre-merge-cost400-20261214 (cutover copy)
#   - prossima-prod-temporal-db-final (at-destroy copy, identical data)
# Rollback = restore a snapshot into a NEW instance and re-point the server
# task definition: the old copy has NO workflow that ran after the cutover
# (README C5 has the caveats).

# (3) VISIBILITY SUBSTRATE RETIRED (#274, Oct 2026): advanced visibility ran
# on a dedicated 2-node OpenSearch domain until 2026-10-10; standard SQL
# visibility now lives in the temporal_visibility database on the temporal
# RDS instance (schema via the bootstrap task with ENABLE_ES=false; verified
# live — executions_visibility receiving rows minutes after the cutover).
# The domain resource is deleted; should ES-grade visibility ever be needed
# again, restore this block + the ENABLE_ES env pair + re-run the bootstrap
# (see README C5).

# (4) Compute - the ECS CLUSTER (D1: created here, REUSED by D2's app task
# definitions; do not create a second cluster in D2).
resource "aws_ecs_cluster" "main" {
  name = "${local.name_prefix}-ecs"

  tags = merge(local.common_tags, {
    Name  = "${local.name_prefix}-ecs"
    Phase = "C"
  })
}

resource "aws_cloudwatch_log_group" "temporal" {
  name              = "/aws/ecs/${local.name_prefix}-temporal"
  retention_in_days = 30

  tags = merge(local.common_tags, {
    Name  = "${local.name_prefix}-temporal-logs"
    Phase = "C"
  })
}

# The FireLens log_router's OWN awslogs group. Created OUT-OF-BAND on
# 2026-08-20 (the AWS FireLens example's default name) during the Datadog
# incident; adopted into Terraform via the import below (review round 1:
# GEN1 - every other group is a managed aws_cloudwatch_log_group with
# retention; this one had NONE = unbounded growth, audit O4). 30d matches
# the C5 posture.
#
# INERT since #388: the router that wrote here is gone from the temporal
# task def. The resource is deliberately KEPT (imported groups must never
# be destroyed through Terraform); its 30d retention ages the historical
# firelens/ streams out and nothing new lands.
import {
  to = aws_cloudwatch_log_group.temporal_firelens
  id = "/ecs/ecs-aws-firelens-sidecar-container"
}

resource "aws_cloudwatch_log_group" "temporal_firelens" {
  name              = "/ecs/ecs-aws-firelens-sidecar-container"
  retention_in_days = 30

  tags = merge(local.common_tags, {
    Name  = "${local.name_prefix}-temporal-firelens-logs"
    Phase = "C"
  })
}

# (5) Execution role: exactly what the task needs - write its logs, read the
# RDS-managed master secret. No ECR pull (public Docker Hub image via NAT).
# D2's app execution role is separate (it needs ECR + the full secret set).
data "aws_iam_policy_document" "ecs_tasks_assume" {
  statement {
    effect  = "Allow"
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["ecs-tasks.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "temporal_task_execution" {
  name               = "${local.name_prefix}-temporal-task-execution"
  assume_role_policy = data.aws_iam_policy_document.ecs_tasks_assume.json

  tags = merge(local.common_tags, {
    Name  = "${local.name_prefix}-temporal-task-execution"
    Phase = "C"
  })
}

resource "aws_iam_role_policy" "temporal_task_execution" {
  name = "${local.name_prefix}-temporal-task-execution"
  role = aws_iam_role.temporal_task_execution.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid    = "WriteOwnLogs"
        Effect = "Allow"
        Action = [
          "logs:CreateLogStream",
          "logs:PutLogEvents",
        ]
        Resource = "${aws_cloudwatch_log_group.temporal.arn}:*"
      },
      {
        Sid    = "ReadTemporalSecrets"
        Effect = "Allow"
        Action = ["secretsmanager:GetSecretValue"]
        Resource = [
          # The RDS-managed master secret of the APP instance (cost-400
          # Phase 2: the temporal databases live there) - what the server's
          # POSTGRES_PWD reads. The retired instance's secret left this list
          # with the instance itself (Phase 2 removal, 2026-12-15; the
          # RDS-managed secret is deleted by RDS with the instance).
          # Scoped to exactly one - not secretsmanager:* (D7 owns the rest).
          aws_db_instance.primary.master_user_secret[0].secret_arn,
        ]
      },
    ]
  })
}

# (6) Task definition - temporalio/auto-setup (exact-tag pinned, multi-arch;
# arm64 verified against Docker Hub 2026-08-18). All-in-one (frontend,
# history, matching, worker) - 1 vCPU / 2 GB until 2026-12-01, 0.25 vCPU /
# 1 GB since (cost-400). ONE task (desired=1):
# a Temporal task outage PAUSES workflows (workers retry) - accepted v1
# posture, same family as the D3 accepted-outage decision; scale to 2 when
# traffic warrants (auto-setup instances are horizontally scale-safe).
resource "aws_ecs_task_definition" "temporal" {
  family                   = "${local.name_prefix}-temporal"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  # Right-sized 2026-12-01 (cost-400) via a plain targeted apply: 30-day
  # peaks 4.6% of 1 vCPU, 0.57 GB of 2 GB. Watch alarms: rightsize_cpu_high /
  # rightsize_memory_high.
  cpu                = 256
  memory             = 1024
  execution_role_arn = aws_iam_role.temporal_task_execution.arn
  # No task role: the server needs no AWS API access beyond its execution role.
  task_role_arn = null

  runtime_platform {
    operating_system_family = "LINUX"
    cpu_architecture        = "ARM64"
  }

  container_definitions = jsonencode([
    {
      name      = "temporal"
      image     = var.temporal_image
      essential = true

      portMappings = [
        {
          containerPort = 7233
          # hostPort is what the API echoes back for awsvpc tasks - include
          # it or the normalized state never matches config (#128).
          hostPort = 7233
          protocol = "tcp"
        },
      ]

      environment = [
        # SQL persistence. Both databases arrived via pg_dump/pg_restore at
        # the cost-400 Phase 2 merge (THE MERGE in the file header). BOOT
        # PATH: with POSTGRES_USER != DBNAME (postgres vs temporal) the
        # auto-setup image does NOT hit the old "skip createdb" path - every
        # boot runs temporal-sql-tool create + schema-ensure for both
        # databases as the app instance's master user (harmless no-ops on
        # the existing DBs; verified live at the cutover + rotation boots).
        # See the (6b) bootstrap task for the fresh-database variant.
        # VISIBILITY ON SQL (#274, Oct 2026): visibility lives in the
        # `temporal_visibility` database on the same Postgres (standard SQL
        # visibility, full schema applied 2026-10-10 via the bootstrap task
        # with ENABLE_ES=false — see the (6b) note). ENABLE_ES=false + the
        # ES_* vars removed: the dedicated OpenSearch visibility domain is
        # gone; existing ES visibility contents were derived data (history
        # lists rebuild as workflows are touched; Temporal's reindex tool
        # exists if a backfill is ever wanted).
        #
        # HOST / USER (cost-400 Phase 2, 2026-12-14 - THE MERGE in the file
        # header): both databases live on the APP instance (rds.tf). The
        # server logs in as that instance's master user; POSTGRES_PWD below
        # reads that instance's RDS-managed secret.
        #
        # TLS: the app instance refuses plaintext connections (pg_hba "no
        # encryption"), so SQL_TLS_ENABLED=true is REQUIRED. Variable names
        # are the ones in the pinned image's config_template.yaml:
        #   SQL_TLS_ENABLED            tls.enabled (default false)
        #   SQL_HOST_VERIFICATION      tls.enableHostVerification (default false)
        #   SQL_CA / SQL_HOST_NAME     tls.caFile / serverName
        # Host verification is OFF - the same encryption-without-identity
        # posture as the app's own DSNs (DB_SSL=require). To turn it on:
        # mount the RDS CA bundle into the container, set SQL_CA to that
        # path and SQL_HOST_VERIFICATION=true.
        { name = "DB", value = "postgres12" },
        { name = "DB_PORT", value = "5432" },
        { name = "POSTGRES_SEEDS", value = aws_db_instance.primary.address },
        { name = "POSTGRES_USER", value = aws_db_instance.primary.username },
        { name = "DBNAME", value = "temporal" },
        { name = "VISIBILITY_DBNAME", value = "temporal_visibility" },
        { name = "ENABLE_ES", value = "false" },
        { name = "SQL_TLS_ENABLED", value = "true" },
        # cost-400 (2026-12-01): warn - the server emitted ~8.6 GB/month of
        # info-level logs (~290 MB/day, the noisiest group in the fleet) for
        # a workload of ~6 agent runs/day. Re-raise to info when debugging a
        # live incident.
        { name = "LOG_LEVEL", value = "warn" },
      ]

      # Explicit empty arrays: the ECS API RETURNS these normalized fields
      # on every register; omitting them in config is a perpetual
      # drift/replace loop (#128). Config == API shape = no noise.
      mountPoints    = []
      systemControls = []
      volumesFrom    = []

      secrets = [
        {
          # Field-extract from the APP instance's RDS-MANAGED secret (never in
          # TF state): the ARN's ":password::" suffix selects the JSON key.
          # Cost-400 Phase 2: this is the secret section (7)'s rule watches.
          name      = "POSTGRES_PWD"
          valueFrom = "${aws_db_instance.primary.master_user_secret[0].secret_arn}:password::"
        },
      ]

      # Plain awslogs to the temporal group - the pre-FireLens shape,
      # restored by the Datadog removal (#388; wave 1 undone).
      logConfiguration = {
        logDriver = "awslogs"
        options = {
          awslogs-group         = aws_cloudwatch_log_group.temporal.name
          awslogs-region        = var.region
          awslogs-stream-prefix = "temporal"
        }
      }
    },
  ])

  tags = merge(local.common_tags, {
    Name  = "${local.name_prefix}-temporal"
    Phase = "C"
  })
}

# (6b) One-off BOOTSTRAP task (run manually once after apply, then never):
# auto-setup's curl ALWAYS sends -u ":" (empty basic auth); the OpenSearch
# access-policy front rejects ANY Authorization header that is not SigV4
# (403 - verified live 2026-08-19), so its ES wait loops forever. This task
# strips the --user args from the bootstrap script (anonymous requests pass
# the Allow-* policy), runs the FULL setup (SQL schemas, ES visibility
# index/template, default namespace, search attributes), and exits. The
# long-running service runs the plain temporalio/server image instead.
resource "aws_ecs_task_definition" "temporal_bootstrap" {
  family                   = "${local.name_prefix}-temporal-bootstrap"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = 1024
  memory                   = 2048
  execution_role_arn       = aws_iam_role.temporal_task_execution.arn

  runtime_platform {
    operating_system_family = "LINUX"
    cpu_architecture        = "ARM64"
  }

  container_definitions = jsonencode([
    {
      name      = "temporal-bootstrap"
      image     = var.temporal_bootstrap_image
      essential = true

      entrypoint = ["bash"]
      command = [
        "-c",
        # Strip the empty --user args auto-setup hardcodes (the 403 trap),
        # then run the unmodified bootstrap.
        "cp /etc/temporal/auto-setup.sh /tmp/s.sh && sed -i 's| --user \"$${ES_USER}\":\"$${ES_PWD}\"||g' /tmp/s.sh && exec bash /tmp/s.sh",
      ]

      environment = [
        # SQL visibility since #274 (Oct 2026): ENABLE_ES=false makes this
        # bootstrap create/verify the temporal_visibility database + schema
        # instead of ES indices.
        #
        # Cost-400 Phase 2 (2026-12-14): the databases live on the APP
        # instance (see THE MERGE in the file header), which refuses plaintext
        # connections - so this task needs TLS too. The auto-setup image's
        # script (its /etc/temporal/auto-setup.sh, verified in the pinned
        # 1.25.2 image) reads POSTGRES_TLS_* - a DIFFERENT set of names from
        # the server image's SQL_TLS_*:
        #   POSTGRES_TLS_ENABLED                  --tls
        #   POSTGRES_TLS_DISABLE_HOST_VERIFICATION
        #   POSTGRES_TLS_CA_FILE / POSTGRES_TLS_SERVER_NAME (to verify the host)
        # With POSTGRES_USER != DBNAME the script also runs `temporal-sql-tool
        # ... create` for both databases - the app master user has CREATEDB.
        # NOT RE-RUN as part of the merge (the move was a dump/restore; the
        # schema arrived with the data): a future re-run is for FRESH databases
        # only (see README C5).
        { name = "DB", value = "postgres12" },
        { name = "DB_PORT", value = "5432" },
        { name = "POSTGRES_SEEDS", value = aws_db_instance.primary.address },
        { name = "POSTGRES_USER", value = aws_db_instance.primary.username },
        { name = "DBNAME", value = "temporal" },
        { name = "VISIBILITY_DBNAME", value = "temporal_visibility" },
        { name = "ENABLE_ES", value = "false" },
        { name = "POSTGRES_TLS_ENABLED", value = "true" },
        { name = "POSTGRES_TLS_DISABLE_HOST_VERIFICATION", value = "true" },
      ]

      secrets = [
        {
          name      = "POSTGRES_PWD"
          valueFrom = "${aws_db_instance.primary.master_user_secret[0].secret_arn}:password::"
        },
      ]

      logConfiguration = {
        logDriver = "awslogs"
        options = {
          awslogs-group         = aws_cloudwatch_log_group.temporal.name
          awslogs-region        = var.region
          awslogs-stream-prefix = "bootstrap"
        }
      }
    },
  ])

  tags = merge(local.common_tags, {
    Name  = "${local.name_prefix}-temporal-bootstrap"
    Phase = "C"
  })
}

resource "aws_ecs_service" "temporal" {
  name            = "${local.name_prefix}-temporal"
  cluster         = aws_ecs_cluster.main.id
  task_definition = aws_ecs_task_definition.temporal.arn
  desired_count   = 1

  # Fargate in the private subnets; the image pulls from Docker Hub via the
  # NAT gateway (enable_nat_gateway=true in tfvars).
  launch_type = "FARGATE"

  network_configuration {
    subnets          = [aws_subnet.private[0].id]
    security_groups  = [aws_security_group.temporal_task.id]
    assign_public_ip = false
  }

  # Deliberately NO load balancer: nothing public fronts Temporal (D4). The
  # "endpoint" is the task ENI's private IP (README C5 - fetch via
  # describe-tasks). D5 adds Cloud Map DNS for stable names.

  # The task fetches its secret via the execution role at container start;
  # ordering the service after the role POLICY kills the classic first-boot
  # race where the task starts before the grant propagates and fails to
  # fetch POSTGRES_PWD ("unable to assume the execution role" crash-loop
  # until ECS retries land after propagation).
  depends_on = [aws_iam_role_policy.temporal_task_execution]


  # #111: Cloud Map registration - the DNS name temporal.prossima.internal
  # resolves to this task's ENI and follows it across redeploys/rotations
  # (consumers dial local.temporal_address_dns in ecs_app.tf).
  service_registries {
    registry_arn = aws_service_discovery_service.d2["temporal"].arn
  }

  tags = merge(local.common_tags, {
    Name  = "${local.name_prefix}-temporal"
    Phase = "C"
  })
}

# (7) Rotation-triggered redeploy (PR #75 review, P1): keep the running task
# in step with the RDS-managed password rotation. EventBridge matches the
# secret's NATIVE "Secret Label Updated" event (source aws.secretsmanager
# - enabled by default for every secret, default bus). The pattern is scoped
# THREE ways: detail-type, labelUpdated=AWSCURRENT (the label Secrets Manager
# moves when the active value changes - covers rotation AND manual updates),
# and resources=[the watched secret ARN]. The Lambda re-checks the ARN
# (belt-and-braces) and forces a new deployment, which starts a replacement
# container that re-resolves POSTGRES_PWD at boot.
#
# WHICH SECRET (cost-400 Phase 2, 2026-12-14): the APP instance's master
# secret - it is what POSTGRES_PWD reads since the merge. Nothing else runs
# on that secret (the app's own services log in as prossima_app with their own
# password in the front secret), so a rotation of it redeploys Temporal and
# nothing else. The retired temporal instance's own secret stays out of the
# rule: its rotations must not redeploy anything.
resource "aws_cloudwatch_log_group" "temporal_rotation_redeploy" {
  name              = "/aws/lambda/${local.name_prefix}-temporal-rotation-redeploy"
  retention_in_days = 30

  tags = merge(local.common_tags, {
    Name  = "${local.name_prefix}-temporal-rotation-redeploy-logs"
    Phase = "C"
  })
}

data "aws_iam_policy_document" "lambda_assume" {
  statement {
    effect  = "Allow"
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "temporal_rotation_redeploy" {
  name               = "${local.name_prefix}-temporal-rotation-redeploy"
  assume_role_policy = data.aws_iam_policy_document.lambda_assume.json

  tags = merge(local.common_tags, {
    Name  = "${local.name_prefix}-temporal-rotation-redeploy"
    Phase = "C"
  })
}

resource "aws_iam_role_policy" "temporal_rotation_redeploy" {
  name = "${local.name_prefix}-temporal-rotation-redeploy"
  role = aws_iam_role.temporal_rotation_redeploy.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        # CreateLogGroup on the EXACT group ARN only (not a wildcard): if
        # the group is ever absent at invoke time the function self-heals
        # instead of failing silently — the 2026-09-01 incident was
        # invisible because the deployed group was missing and this action
        # was absent.
        Sid    = "WriteOwnLogs"
        Effect = "Allow"
        Action = [
          "logs:CreateLogGroup",
          "logs:CreateLogStream",
          "logs:PutLogEvents",
        ]
        Resource = [
          aws_cloudwatch_log_group.temporal_rotation_redeploy.arn,
          "${aws_cloudwatch_log_group.temporal_rotation_redeploy.arn}:*",
        ]
      },
      {
        # Exactly one permission on exactly one resource: force a new
        # deployment of the Temporal service. No ecs:*, no cluster-wide grant.
        Sid      = "ForceTemporalRedeploy"
        Effect   = "Allow"
        Action   = ["ecs:UpdateService"]
        Resource = aws_ecs_service.temporal.id
      },
    ]
  })
}

data "archive_file" "temporal_rotation_redeploy" {
  type        = "zip"
  source_file = "${path.module}/lambda/temporal_rotation_redeploy.py"
  # .terraform/ is gitignored; the zip is a build artifact, not source.
  output_path = "${path.module}/.terraform/tmp/temporal_rotation_redeploy.zip"
}

resource "aws_lambda_function" "temporal_rotation_redeploy" {
  function_name = "${local.name_prefix}-temporal-rotation-redeploy"
  role          = aws_iam_role.temporal_rotation_redeploy.arn

  runtime       = "python3.13"
  handler       = "temporal_rotation_redeploy.handler"
  architectures = ["arm64"]

  filename         = data.archive_file.temporal_rotation_redeploy.output_path
  source_code_hash = data.archive_file.temporal_rotation_redeploy.output_base64sha256

  timeout = 30

  environment {
    variables = {
      TEMPORAL_ECS_CLUSTER   = aws_ecs_cluster.main.name
      TEMPORAL_ECS_SERVICE   = aws_ecs_service.temporal.name
      TEMPORAL_DB_SECRET_ARN = aws_db_instance.primary.master_user_secret[0].secret_arn
    }
  }

  tags = merge(local.common_tags, {
    Name  = "${local.name_prefix}-temporal-rotation-redeploy"
    Phase = "C"
  })
}

resource "aws_cloudwatch_event_rule" "temporal_db_rotation" {
  name        = "${local.name_prefix}-temporal-db-rotation"
  description = "The secret behind Temporal's POSTGRES_PWD (the app RDS instance's master secret since cost-400 Phase 2): an AWSCURRENT label move (rotation) triggers an ECS redeploy so the task re-resolves the password."

  event_pattern = jsonencode({
    source      = ["aws.secretsmanager"]
    detail-type = ["Secret Label Updated"]
    resources   = [aws_db_instance.primary.master_user_secret[0].secret_arn]
    detail = {
      labelUpdated = ["AWSCURRENT"]
    }
  })

  tags = merge(local.common_tags, {
    Name  = "${local.name_prefix}-temporal-db-rotation"
    Phase = "C"
  })
}

resource "aws_cloudwatch_event_target" "temporal_db_rotation" {
  rule = aws_cloudwatch_event_rule.temporal_db_rotation.name
  arn  = aws_lambda_function.temporal_rotation_redeploy.arn
}

resource "aws_lambda_permission" "temporal_db_rotation" {
  statement_id  = "AllowEventBridgeTemporalDbRotation"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.temporal_rotation_redeploy.function_name
  principal     = "events.amazonaws.com"
  source_arn    = aws_cloudwatch_event_rule.temporal_db_rotation.arn
}
