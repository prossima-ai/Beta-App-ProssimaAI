#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# Phase D2 - secret-schema CONTRACT TEST (cross-file).
#
# Proves the two halves of the D2 secrets contract cannot drift apart:
#   - ecs_app.tf task-def `secrets` blocks reference keys as
#     valueFrom = "${aws_secretsmanager_secret.d2[<family>].arn}:<KEY>::"
#   - scripts/populate_d2_secrets.sh REQUIRED lists define what is
#     guaranteed present in each family's secret payload.
#
# A referenced-but-not-REQUIRED key fails the ECS task AT START (absent
# secret value); a REQUIRED-but-not-referenced key is dead inventory. Both
# directions are asserted, per family (front/core/oauth/connectors).
#
# Second direction (ticket #463): for the env-key prefixes watched below, every
# key the CODE reads must be provided by ecs_app.tf (a secrets entry or a
# plain env entry) or be explicitly listed as optional-with-a-default - and
# nothing ecs_app.tf provides under those prefixes may be unread. The
# WhatsApp keys existed in code and in neither file until this was added.
#
# Static parse only - no AWS, no terraform, no secrets read. Run before any
# change that touches either file or adds a watched key to the code:
#   bash infra/aws/scripts/check_d2_secret_contract.sh
# ---------------------------------------------------------------------------
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TF_FILE="$SCRIPT_DIR/../ecs_app.tf"
# temporal.tf is scanned for standalone-secret valueFrom refs (its
# temporal_datadog family was removed by the Datadog removal #388; the
# scan stays so any future standalone secret is contracted too).
TF_FILE_2="$SCRIPT_DIR/../temporal.tf"
# datadog_agent.tf (spec #283) carries the DBM family's task-def secrets
# refs (the datadog-db keys).
TF_FILE_3="$SCRIPT_DIR/../datadog_agent.tf"
# egress.tf (E6, #26) carries the egress-proxy family's task-def secrets
# refs (the shared EGRESS_PROXY_JWT_SECRET).
TF_FILE_4="$SCRIPT_DIR/../egress.tf"
POPULATE="$SCRIPT_DIR/populate_d2_secrets.sh"

PY=$(cat <<'PYEOF'
import os, re, sys

tf = open(os.environ["D2_TF_FILE"], encoding="utf-8").read()
if os.path.exists(os.environ.get("D2_TF_FILE_2", "")):
    tf += open(os.environ["D2_TF_FILE_2"], encoding="utf-8").read()
if os.path.exists(os.environ.get("D2_TF_FILE_3", "")):
    tf += open(os.environ["D2_TF_FILE_3"], encoding="utf-8").read()
if os.path.exists(os.environ.get("D2_TF_FILE_4", "")):
    tf += open(os.environ["D2_TF_FILE_4"], encoding="utf-8").read()
pop = open(os.environ["D2_POPULATE_FILE"], encoding="utf-8").read()

# Env-key prefixes whose code -> deploy-path direction is checked (below).
CODE_ENV_PREFIXES = ("WHATSAPP_",)

# --- Terraform side: every valueFrom key, grouped by secret family --------
tf_refs = {}  # family -> set(keys)
for m in re.finditer(
    r'aws_secretsmanager_secret\.d2\["([\w-]+)"\]\.arn\}:([A-Z0-9_]+)::', tf
):
    tf_refs.setdefault(m.group(1), set()).add(m.group(2))
# Standalone secret resources outside the d2 map (whose
# name matches the populate family with - vs _): normalize underscores so
# those families are contracted too instead of silently invisible.
for m in re.finditer(
    r'aws_secretsmanager_secret\.(\w+)\.arn\}:([A-Z0-9_]+)::', tf
):
    tf_refs.setdefault(m.group(1).replace("_", "-"), set()).add(m.group(2))

# --- Script side: REQUIRED lists -------------------------------------------
req = {}
# REQUIRED_FRONT = [ ... ] block list:
m = re.search(r"REQUIRED_FRONT\s*=\s*\[(.*?)\]", pop, re.DOTALL)
if not m:
    sys.exit("FATAL: REQUIRED_FRONT list not found in populate script")
req["front"] = set(re.findall(r'"([A-Z0-9_]+)"', m.group(1)))
# build("<family>", [ ...required... ], [ ...optional... ]) inline calls:
for m in re.finditer(r'build\("([\w-]+)",\s*\[(.*?)\]\s*,\s*\[', pop, re.DOTALL):
    req[m.group(1)] = set(re.findall(r'"([A-Z0-9_]+)"', m.group(2)))

# --- Compare (both directions, per family) --------------------------------
families = sorted(set(tf_refs) | set(req))
failures = []
for fam in families:
    tf_keys = tf_refs.get(fam, set())
    req_keys = req.get(fam, set())
    missing = sorted(req_keys - tf_keys)   # populated but never injected
    extra = sorted(tf_keys - req_keys)     # injected but not guaranteed
    if missing:
        failures.append(
            f"[{fam}] populated-but-not-referenced in ecs_app.tf (dead inventory): {missing}"
        )
    if extra:
        failures.append(
            f"[{fam}] referenced-in-ecs_app.tf-but-not-REQUIRED (task FAILS AT START once the key is absent from the payload): {extra}"
        )

if failures:
    print("D2 SECRET-CONTRACT MISMATCH:")
    for f in failures:
        print(f"  - {f}")
    print("Fix: keep the REQUIRED lists in populate_d2_secrets.sh and the")
    print("secrets blocks in ecs_app.tf in sync (key = env var name).")
    sys.exit(1)

for fam in families:
    print(f"  [{fam}] {len(tf_refs.get(fam, set()))} keys - contract OK")
print("D2 secret contract OK: ecs_app.tf secrets blocks == populate-script REQUIRED lists.")

# --- Code -> deploy path, for the watched prefixes -------------------------
# Env keys the code reads but the deploy path deliberately does not set, each
# with its reason. Every entry is a decision; keep the list short.
CODE_OPTIONAL_KEYS = {
    # The monthly send cap: the code defaults it (1000, front/lib/whatsapp/
    # send_ledger.ts) and it must be identical on every front container - a
    # Terraform value set on one container would split the cap gate between
    # the services that send.
    "WHATSAPP_MONTHLY_SEND_CAP",
}
# infra/aws/ecs_app.tf -> the repository root (infra/aws -> infra -> repo).
repo_root = os.path.abspath(
    os.path.join(os.path.dirname(os.environ["D2_TF_FILE"]), "..", "..")
)
GETTER = re.compile(
    r"EnvironmentConfig\.get(?:Optional)?EnvVariable\(\s*[\"']([A-Z0-9_]+)[\"']"
)
code_env = {}  # key -> "relative/path:line"
for base in ("front", "connectors/src"):
    for dirpath, dirnames, filenames in os.walk(os.path.join(repo_root, base)):
        dirnames[:] = [d for d in dirnames if d not in ("node_modules", "dist")]
        for fn in filenames:
            if not fn.endswith(".ts") or fn.endswith(".test.ts"):
                continue
            path = os.path.join(dirpath, fn)
            with open(path, encoding="utf-8", errors="replace") as f:
                text = f.read()
            # The key often sits on the line AFTER the getter call (a wrapped
            # argument), so each match may span lines - hence the whole-file
            # search, with the line number taken from the match's start.
            for m in GETTER.finditer(text):
                if m.group(1).startswith(CODE_ENV_PREFIXES):
                    lineno = text.count("\n", 0, m.start()) + 1
                    code_env.setdefault(
                        m.group(1),
                        f"{os.path.relpath(path, repo_root)}:{lineno}",
                    )

provided = set()
for keys in tf_refs.values():
    provided.update(keys)
provided.update(re.findall(r'\{\s*name\s*=\s*"([A-Z0-9_]+)"\s*,\s*value\s*=', tf))
provided = {k for k in provided if k.startswith(CODE_ENV_PREFIXES)}

code_failures = []
for key in sorted(set(code_env) - provided - set(CODE_OPTIONAL_KEYS)):
    code_failures.append(
        f"{key} is read by the code ({code_env[key]}) but ecs_app.tf provides it nowhere "
        f"- add a secrets/env entry (+ the populate REQUIRED list), or allowlist it with a reason"
    )
for key in sorted(set(CODE_OPTIONAL_KEYS) - set(code_env)):
    code_failures.append(
        f"{key} is allowlisted as optional but no code reads it - remove it from CODE_OPTIONAL_KEYS"
    )
for key in sorted(provided - set(code_env)):
    code_failures.append(
        f"{key} is provided by ecs_app.tf but no code reads it (dead inventory)"
    )

if code_failures:
    print("CODE -> DEPLOY-PATH MISMATCH (prefixes %s):" % (CODE_ENV_PREFIXES,))
    for f in code_failures:
        print(f"  - {f}")
    sys.exit(1)
print(
    "Code -> deploy path OK for %s: %d key(s) read by the code, all provided or allowlisted."
    % (CODE_ENV_PREFIXES, len(code_env))
)
PYEOF
)

D2_TF_FILE="$TF_FILE" D2_TF_FILE_2="$TF_FILE_2" D2_TF_FILE_3="$TF_FILE_3" D2_TF_FILE_4="$TF_FILE_4" D2_POPULATE_FILE="$POPULATE" python3 -c "$PY"
