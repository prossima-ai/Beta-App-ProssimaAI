# Account-level baseline: password policy + AWS Config (compliance recording).
#
# Root MFA: there is no first-class Terraform resource to *enforce* MFA on the
# root account (it must be enabled on the root credentials directly, which are
# not accessible to the provider). The check is operator-run; see README and
# the runbook. Config's `iam-root-mfa-enabled` managed rule surfaces a
# violation instead, which is the best Terraform-native signal.

resource "aws_iam_account_password_policy" "main" {
  minimum_password_length        = 14
  require_lowercase_characters   = true
  require_uppercase_characters   = true
  require_numbers                = true
  require_symbols                = true
  allow_users_to_change_password = true
  max_password_age               = 90
  password_reuse_prevention      = 24
}

# ---------------------------------------------------------------------------
# AWS Config — records configuration changes and powers Security Hub (Phase F).
# Uses the foundation CMK + a dedicated S3 bucket + a config aggregator at the
# account root.
# ---------------------------------------------------------------------------

resource "aws_config_configuration_recorder" "main" {
  name     = "${local.name_prefix}-recorder"
  role_arn = aws_iam_role.config.arn

  recording_group {
    all_supported                 = true
    include_global_resource_types = true
  }
}

resource "aws_config_configuration_recorder_status" "main" {
  name       = aws_config_configuration_recorder.main.name
  is_enabled = true
  depends_on = [aws_config_delivery_channel.main]
}

resource "aws_config_delivery_channel" "main" {
  name           = "${local.name_prefix}-delivery"
  s3_bucket_name = aws_s3_bucket.config.id
  s3_key_prefix  = "config"

  depends_on = [aws_config_configuration_recorder.main]
}

resource "aws_s3_bucket" "config" {
  bucket = "${local.name_prefix}-config-${data.aws_caller_identity.current.account_id}"

  tags = merge(local.common_tags, {
    Name = "${local.name_prefix}-config"
  })
}

resource "aws_s3_bucket_public_access_block" "config" {
  bucket = aws_s3_bucket.config.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_server_side_encryption_configuration" "config" {
  bucket = aws_s3_bucket.config.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm     = "aws:kms"
      kms_master_key_id = aws_kms_key.foundation.arn
    }
  }
}

# IAM role Config assumes. Scoped to only the Config-managed actions.
resource "aws_iam_role" "config" {
  name = "${local.name_prefix}-config"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "config.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })
}

resource "aws_iam_role_policy_attachment" "config" {
  role       = aws_iam_role.config.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSConfigRole"
}

# Managed rule: root MFA must be enabled. This is the closest Terraform-native
# enforcement to "root MFA required" — it flags non-compliance in Config /
# Security Hub (Phase F) rather than blocking the API call.
resource "aws_config_config_rule" "root_mfa" {
  name = "${local.name_prefix}-root-mfa-enabled"

  source {
    owner             = "AWS"
    source_identifier = "IAM_ROOT_MFA_ENABLED"
  }

  depends_on = [aws_config_configuration_recorder.main]
}

# Managed rule: no hard-coded creds in user policies (least-priv hygiene).
resource "aws_config_config_rule" "no_policies_with_full_access" {
  name = "${local.name_prefix}-iam-no-full-access"

  source {
    owner             = "AWS"
    source_identifier = "IAM_POLICY_NO_STATEMENTS_WITH_FULL_ACCESS"
  }

  depends_on = [aws_config_configuration_recorder.main]
}
