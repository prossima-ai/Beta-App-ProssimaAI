# AWS Infrastructure — Terraform

Terraform for the ProssimaAI AWS production deployment (ap-southeast-2).
Tracks Phase B (WS-0 foundation) onward of the AWS cutover.

## Layout

```
infra/aws/
├── backend.tf        # S3 backend + DynamoDB lock (bootstrap separately — see below)
├── versions.tf       # provider pins + terraform version
├── variables.tf      # all inputs (region, project, az count, cidr, ...)
├── locals.tf         # derived names/tags
├── kms.tf            # CMK used for S3, CloudTrail, ECR, logs
├── vpc.tf            # VPC, 3-AZ pub/private subnets, IGW, NAT, VPC endpoints
├── cloudtrail.tf     # org trail → S3
├── account.tf        # root MFA enforce + account password policy
├── outputs.tf        # exported ids (vpc, subnets, kms, etc.)
└── terraform.tfvars  # per-env values (gitignored in prod; committed here for v1)
```

## Bootstrap (one-time, operator-run)

The S3 backend + DynamoDB lock must exist *before* `terraform init` can use them.
They cannot manage themselves. Create them with the bootstrap bucket module:

```bash
# 1. One-time: create the tfstate bucket + lock table.
aws s3api create-bucket \
  --bucket prossima-aws-tfstate \
  --region ap-southeast-2 \
  --create-bucket-configuration LocationConstraint=ap-southeast-2
aws s3api put-bucket-versioning --bucket prossima-aws-tfstate \
  --versioning-configuration Status=Enabled
aws s3api put-bucket-encryption --bucket prossima-aws-tfstate \
  --server-side-encryption-configuration \
    '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"AES256"}}]}'
aws dynamodb create-table \
  --table-name prossima-aws-tfstate-lock \
  --attribute-definitions AttributeName=LockID,AttributeType=S \
  --key-schema AttributeName=LockID,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST \
  --region ap-southeast-2
```

Then:

```bash
cd infra/aws
terraform init      # uses backend.tf (S3 + DynamoDB)
terraform plan      # must be clean before any apply
terraform apply
```

## Verification

- `terraform fmt -check -recursive` — formatting
- `terraform validate` — syntax + provider schema (no AWS creds needed for init-free validate of pure-HCL, but `terraform init` downloads providers)
- `terraform plan` — operator-run in the real account; DoD is *clean, no unexpected diff*

## Region

`ap-southeast-2` (Sydney). Single-region for v1 (Phase D TICKET-D6 makes
`isMainRegion()` true for this region).
