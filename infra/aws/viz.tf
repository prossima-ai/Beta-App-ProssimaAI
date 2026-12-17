# ---------------------------------------------------------------------------
# viz.tf — the Frame renderer service (ticket #553, spec #549).
#
# ADDITIVE-ONLY deployment of the viz Next.js app (viz/ + dockerfiles/viz.Dockerfile):
# a target group, ONE listener rule on the EXISTING api 443 listener, a task
# definition, and a 1-task service. The ECR repo (ecr.tf), the log group +
# execution role (locals in ecs_app.tf) join the existing for_each maps.
#
# Why path-prefix routing (decision on #549): no DNS change (the Hostinger
# zone cannot serve a new subdomain docroot), no cert change (the api SAN is
# already on the listener cert — avoids the #112 renewal-debt class), no
# Hostinger leg, no new EIP. The SPA picks the render URL up at RUNTIME via
# VIZ_PUBLIC_URL (auth-context + share metadata) — no SPA rebuild.
#
# Secrets: NONE (deliberate, spec decision). The render service forwards the
# 1-minute viz JWT back to the front API (/api/v1/viz/*); its task def has no
# secrets block and its execution role reads no secret (tika precedent).
#
# Sizing: 0.25 vCPU / 1 GB for the verification battery week; right-size to
# 512 MB after observing MemoryUtilization (the #549 cost plan, tika-gating
# pattern).
# ---------------------------------------------------------------------------

resource "aws_lb_target_group" "viz" {
  name        = "${local.name_prefix}-viz"
  port        = 3000
  protocol    = "HTTP"
  target_type = "ip"
  vpc_id      = aws_vpc.main.id

  # Frames are stateless; quick drain.
  deregistration_delay = 30

  health_check {
    # The healthz route exists in the app (viz/app/api/healthz) and answers
    # under the basePath without dependencies.
    path                = "/viz/api/healthz"
    matcher             = "200"
    interval            = 30
    timeout             = 10
    healthy_threshold   = 2
    unhealthy_threshold = 3
  }

  tags = merge(local.common_tags, {
    Name  = "${local.name_prefix}-viz-tg"
    Phase = "D"
  })
}

resource "aws_lb_listener_rule" "viz" {
  listener_arn = aws_lb_listener.https.arn
  # connectors_webhooks holds 100 (host-scoped). This rule is host AND path
  # scoped (mirrors the connectors rule's two-condition shape — conditions
  # are ANDed), so the connectors host never serves viz and /viz/* on api
  # never reaches front-api.
  priority = 110

  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.viz.arn
  }

  condition {
    host_header {
      values = ["api.${local.app_domain}"]
    }
  }

  condition {
    path_pattern {
      values = ["/viz/*"]
    }
  }
}

resource "aws_ecs_task_definition" "viz" {
  family                   = "${local.name_prefix}-viz"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"

  cpu    = 256
  memory = 1024

  execution_role_arn = aws_iam_role.d2_execution["viz"].arn
  task_role_arn      = null

  runtime_platform {
    operating_system_family = "LINUX"
    cpu_architecture        = "ARM64"
  }

  container_definitions = jsonencode([
    {
      name      = "viz"
      image     = "${local.ecr_registry}/uday/viz:latest-arm64"
      essential = true

      portMappings = [
        {
          containerPort = 3000
          hostPort      = 3000
          protocol      = "tcp"
        },
      ]

      # Container liveness mirrors the TG check: node's fetch (node 24,
      # web-session lesson — no curl dependency) against the healthz route
      # under the baked basePath.
      healthCheck = {
        command     = ["CMD-SHELL", "node -e \"fetch('http://localhost:3000/viz/api/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))\""]
        interval    = 30
        timeout     = 5
        retries     = 3
        startPeriod = 60
      }

      # NO secrets block BY DESIGN — see header. Plain config only:
      environment = [
        # Must agree with the Dockerfile's baked VIZ_BASE_PATH (next start
        # re-reads next.config at runtime; build and runtime must match).
        { name = "VIZ_BASE_PATH", value = "/viz" },
        { name = "PORT", value = "3000" },
        { name = "NODE_ENV", value = "production" },
        { name = "LOG_LEVEL", value = "info" },
        { name = "AWS_REGION", value = var.region },
        # Share-mode SSR: the server fetches frame content + file refs with
        # the 1-minute access token front minted. Via NAT to the public ALB;
        # no Cloud Map registry — nothing internal calls viz, browsers reach
        # it only through the ALB.
        { name = "UDAY_FRONT_API", value = local.public_urls.api },
        # The in-app RPC handshake is origin-gated BY THE VIZ APP against
        # this list (isOriginAllowed); the parent side is permissive
        # (targetOrigin "*"). The parent page origin is the app host.
        { name = "ALLOWED_VISUALIZATION_ORIGIN", value = local.public_urls.app },
      ]

      logConfiguration = local.awslogs_app_log["viz"]
    },
  ])

  tags = merge(local.common_tags, {
    Name  = "${local.name_prefix}-viz"
    Phase = "D"
  })
}

resource "aws_ecs_service" "viz" {
  name            = "${local.name_prefix}-viz"
  cluster         = aws_ecs_cluster.main.id
  task_definition = aws_ecs_task_definition.viz.arn
  desired_count   = 1

  # FARGATE_SPOT since 2026-12-17 (cost-400 phase 3b): rendering requests
  # are stateless and short; a reclaim costs one retried render. See the
  # connectors_workers service in ecs_app.tf for the general rationale.
  capacity_provider_strategy {
    capacity_provider = "FARGATE_SPOT"
    weight            = 1
    base              = 0
  }

  # The provider refuses a capacity_provider_strategy update without this
  # (plan error, live 2026-12-17): ECS must deploy a fresh task to pick up
  # the new placement. No-op applies never touch the service, so this does
  # not cause churn outside real changes.
  force_new_deployment = true

  network_configuration {
    subnets          = aws_subnet.private[*].id
    security_groups  = [aws_security_group.d2_app_task.id]
    assign_public_ip = false
  }

  load_balancer {
    target_group_arn = aws_lb_target_group.viz.arn
    container_name   = "viz"
    container_port   = 3000
  }

  health_check_grace_period_seconds = 60

  tags = merge(local.common_tags, {
    Name  = "${local.name_prefix}-viz"
    Phase = "D"
  })
}
