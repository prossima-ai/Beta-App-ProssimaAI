locals {
  # Stable name prefix: `prossima-prod`. Resources that disallow hyphens
  # (S3 bucket names where DNS matters) use `name_slug` with separators.
  name_prefix = "${var.project}-${var.environment}"

  # Spread subnets as /19 so 3 AZs fit comfortably in the /16 with headroom.
  #   az[0]: 10.42.0.0/19   public, 10.42.32.0/19  private
  #   az[1]: 10.42.64.0/19  public, 10.42.96.0/19  private
  #   az[2]: 10.42.128.0/19 public, 10.42.160.0/19 private
  # `cidrsubnets` takes the VPC /16 and a list of newbits (one per output CIDR);
  # it carves contiguous, non-overlapping blocks in order. We interleave
  # [pub0, priv0, pub1, priv1, ...] so each AZ's public+private pair is
  # adjacent (easier to reason about), then split the result by parity.
  # newbits = 3 because 2^3 = 8 subnets of /19 fit in a /16.
  _subnet_cidrs = cidrsubnets(var.vpc_cidr, [
    for i in range(var.az_count * 2) : 3
  ])
  public_subnet_cidrs  = [for i in range(var.az_count) : local._subnet_cidrs[i * 2]]
  private_subnet_cidrs = [for i in range(var.az_count) : local._subnet_cidrs[i * 2 + 1]]

  # Common tag set appended on top of provider default_tags where a resource
  # wants a Phase/Service tag (Phase F cost-allocation convention).
  common_tags = {
    Phase = "B"
  }
}
