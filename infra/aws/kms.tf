# A single customer-managed CMK (KMS) used as the default encryption key for
# every resource that supports SSE-KMS in this foundation: CloudTrail logs,
# the tfstate-style operational buckets, VPC Flow Logs, and (Phase B3) ECR.
# Phase C re-uses it for RDS/ElastiCache/OpenSearch; Phase C6 for the 9 app
# buckets. Keeping one key here avoids a key-per-service sprawl and lets the
# Phase F cost-allocation tags roll up under one ARN.

resource "aws_kms_key" "foundation" {
  description             = "${local.name_prefix} foundation CMK — CloudTrail, ops buckets, ECR, VPC flow logs."
  deletion_window_in_days = 30
  enable_key_rotation     = true

  # Multi-region is OFF by intent: single-region v1 (plan §Decisions).
  multi_region = false

  tags = local.common_tags
}

resource "aws_kms_alias" "foundation" {
  name          = "alias/${local.name_prefix}-foundation"
  target_key_id = aws_kms_key.foundation.key_id
}
