#!/usr/bin/env python3
"""Validate the Slack app manifest for the deploy-notification bot.

Checks .github/configs/slack/app-manifest.{yaml,json} against the Slack app
manifest constraints (docs.slack.dev/reference/app-manifest) and against the
scopes the CI workflows actually use — the method inventory is SCANNED from
.github/workflows/ and .github/actions/, not hardcoded, so a workflow newly
calling a Slack API method (or one falling out of use) flips this check
without anyone remembering to update a list here. Run before editing the
manifest; a manifest rejected at app-creation time wastes an operator
round-trip.

Usage: python3 scripts/check_slack_manifest.py
"""

import json
import re
import sys
from pathlib import Path

try:
    import yaml
except ImportError:
    print("FAIL: PyYAML is required (python3 -m pip install --user pyyaml)")
    sys.exit(1)

REPO = Path(__file__).resolve().parent.parent
YAML_PATH = REPO / ".github/configs/slack/app-manifest.yaml"
JSON_PATH = REPO / ".github/configs/slack/app-manifest.json"
SCAN_DIRS = [REPO / ".github/workflows", REPO / ".github/actions"]

# Slack Web API methods this repo's CI may call, mapped to the bot-token
# scopes each requires (every listed scope is required: conversations.info
# carries both the public-channel and the private-channel scope). A method
# NOT in this map that shows up in a workflow fails the check — add the
# method and its scope here, then add the scope to the manifest.
METHOD_TO_SCOPES = {
    "chat.postMessage": ["chat:write"],
    "users.lookupByEmail": ["users:read.email"],
    "conversations.info": ["channels:read", "groups:read"],
}

# Where method calls appear: slackapi action `method:` inputs and raw
# `slack.com/api/<method>` curls in run: blocks.
METHOD_CALL_RE = re.compile(r"method:[ =]*[\"']?([A-Za-z_.]+)")
API_URL_RE = re.compile(r"slack\.com/api/([A-Za-z_.]+)")


def fail(msg: str) -> None:
    print(f"FAIL: {msg}")
    sys.exit(1)


def scan_method_usage() -> tuple[dict[str, list[str]], list[str]]:
    """Return ({method: [files]}, [unknown method calls]) across CI files."""
    used: dict[str, list[str]] = {}
    unknown: list[str] = []
    for scan_dir in SCAN_DIRS:
        for path in sorted(scan_dir.rglob("*")):
            if not path.is_file() or path.suffix not in (".yml", ".yaml"):
                continue
            text = path.read_text(errors="replace")
            rel = str(path.relative_to(REPO))
            # `method:` is a generic input name — only treat it as a Slack
            # call when the file is Slack-related at all; otherwise a plain
            # HTTP-method input (e.g. `method: GET` on a curl step) would
            # false-positive here. The slack.com/api regex needs no guard.
            regexes = (METHOD_CALL_RE, API_URL_RE)
            if "slack" not in text.lower():
                regexes = (API_URL_RE,)
            for regex in regexes:
                for method in regex.findall(text):
                    if method in METHOD_TO_SCOPES:
                        files = used.setdefault(method, [])
                        if rel not in files:
                            files.append(rel)
                    elif method not in unknown:
                        unknown.append(f"{method} (in {rel})")
    return used, unknown


def main() -> None:
    manifest = yaml.safe_load(YAML_PATH.read_text())
    manifest_json = json.loads(JSON_PATH.read_text())

    if manifest != manifest_json:
        fail("YAML and JSON manifests differ — keep them byte-equivalent in meaning")

    name = manifest["display_information"]["name"]
    if len(name) > 35:
        fail(f"display_information.name exceeds 35 chars: {name!r} ({len(name)})")

    display_name = manifest["features"]["bot_user"]["display_name"]
    if len(display_name) > 80 or not re.fullmatch(r"[a-z0-9._-]+", display_name):
        fail(f"bot_user.display_name invalid (max 80 chars, [a-z0-9._-]): {display_name!r}")

    bg = manifest["display_information"].get("background_color", "")
    if not re.fullmatch(r"#[0-9A-Fa-f]{3}|#[0-9A-Fa-f]{6}", bg):
        fail(f"background_color must be 3- or 6-digit hex: {bg!r}")

    used, unknown = scan_method_usage()
    if unknown:
        fail("Slack API method(s) not in METHOD_TO_SCOPES — add the method's "
             f"scope mapping here and to the manifest: {'; '.join(unknown)}")
    if not used:
        fail("no Slack API method usage found under .github/ — the manifest "
             "would grant scopes nothing uses; investigate before shipping")

    scopes = manifest["oauth_config"]["scopes"]["bot"]
    required: set[str] = set()
    for method, files in sorted(used.items()):
        for scope in METHOD_TO_SCOPES[method]:
            required.add(scope)
            if scope not in scopes:
                fail(f"scope {scope!r} (for {method}, called in {files[0]}) "
                     "missing from oauth_config.scopes.bot")
    unused = [s for s in scopes if s not in required]
    if unused:
        fail("manifest grants scope(s) no scanned workflow uses (the manifest "
             f"maps 1:1 to usage): {', '.join(sorted(unused))} — remove them")

    settings = manifest["settings"]
    if settings.get("token_rotation_enabled"):
        fail("token_rotation_enabled must be false — the xoxb token is the "
             "SLACK_BOT_TOKEN GitHub secret; rotation breaks every deploy workflow")
    if settings.get("socket_mode_enabled"):
        fail("socket_mode_enabled must be false — no app tokens exist to connect with")
    if settings.get("event_subscriptions"):
        fail("event_subscriptions must be absent — the bot only calls Web API methods")

    print(
        f"OK: manifest valid ({name}, bot scopes: {', '.join(scopes)}); "
        f"methods scanned from CI: {', '.join(sorted(used))}; "
        "YAML and JSON in sync"
    )


if __name__ == "__main__":
    main()
