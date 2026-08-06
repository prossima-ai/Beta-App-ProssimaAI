# All inputs for the foundation. Defaults are the production v1 values;
# override per-env via terraform.tfvars or -var flags.

variable "project" {
  type        = string
  description = "Short project slug used as a name prefix for every resource."
  default     = "prossima"
}

variable "environment" {
  type        = string
  description = "Environment name (prod, staging, ...). Single-region prod for v1."
  default     = "prod"
}

variable "region" {
  type        = string
  description = "AWS region. ap-southeast-2 is the locked decision for v1 (see plan §Decisions)."
  default     = "ap-southeast-2"
}

variable "vpc_cidr" {
  type        = string
  description = "VPC CIDR. /16 leaves room for 3 AZs of pub/private subnets."
  default     = "10.42.0.0/16"
  validation {
    condition     = can(cidrhost(var.vpc_cidr, 0))
    error_message = "vpc_cidr must be a valid IPv4 CIDR (e.g. 10.42.0.0/16)."
  }
}

variable "az_count" {
  type        = number
  description = "Number of AZs to use. 3 gives Multi-AZ RDS/ElastiCache spread (Phase C)."
  default     = 3
  validation {
    condition     = contains([2, 3, 4], var.az_count)
    error_message = "az_count must be 2, 3, or 4."
  }
}

variable "enable_nat_gateway" {
  type        = bool
  description = <<EOF
Whether to provision NAT Gateways (one per AZ). Set false for `terraform plan`
in a scratch account where egress cost is unwanted; the private subnets then
rely on VPC endpoints only. Production v1 = true.
EOF
  default     = true
}

variable "allowed_admin_cidr_blocks" {
  type        = list(string)
  description = "CIDR blocks allowed to reach any admin-facing SG (currently none are public; reserved for bastion/debug)."
  default     = []
}

variable "cloudtrail_s3_retention_days" {
  type        = number
  description = "CloudTrail S3 lifecycle retention in days."
  default     = 365
}
