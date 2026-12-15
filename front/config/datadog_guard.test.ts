import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

// Tripwire for the Datadog removal (epic #386; browser leg #392).
//
// This fork absorbs upstream changes, and upstream still ships Datadog browser
// telemetry. An absorb can therefore bring the wiring back unnoticed — a
// loader for the RUM script in the SPA's index.html, an `@datadog/browser-*`
// dependency, a Datadog build-time variable in a workflow — and the SDK would
// load for every visitor again. A hit here has to be a deliberate decision,
// not an accident that ships.
//
// What is guarded is WIRING. Content that merely names the vendor is matched
// by none of these patterns on purpose: the Datadog MCP-server catalog entry
// (users may connect their own Datadog account), Slack message-formatter
// fixtures, the marketing site's "trusted by" logos, and the `dd-privacy-mask`
// class of the app's own privacy mode.

// import.meta.dirname (typed by @types/node) is shimmed by vitest to the
// real filesystem path in every test environment (node and jsdom); the URL
// fallback covers exotic runtimes where pathless URLs would break pathname
// derivation.
const TEST_DIR: string =
  typeof import.meta.dirname === "string"
    ? import.meta.dirname
    : path.dirname(decodeURIComponent(new URL(import.meta.url).pathname));
const REPO_ROOT = path.resolve(TEST_DIR, "..", "..");

// This file names the wiring it forbids (patterns and samples below), so it is
// the one source file left out of its own scan.
const GUARD_FILE = path.join(TEST_DIR, "datadog_guard.test.ts");

// Everything that can end up in a browser bundle.
const SOURCE_TREES = [
  "front",
  "front-spa",
  "extension",
  "marketing",
  "sparkle/src",
];
const SOURCE_EXTENSIONS = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".json",
  ".html",
  ".css",
  ".yml",
  ".yaml",
  ".toml",
]);
// Build outputs and vendored code are never source.
const SKIPPED_DIR_NAMES = new Set([
  "node_modules",
  "dist",
  "build",
  ".next",
  "coverage",
]);

type WiringPattern = { pattern: RegExp; what: string };

const SOURCE_WIRING_PATTERNS: readonly WiringPattern[] = [
  { pattern: /@datadog\//, what: "a Datadog SDK package" },
  { pattern: /\bdatadogLogs\b/, what: "the browser-logs client" },
  { pattern: /\bdatadogLogger\b/, what: "the old Datadog-backed logger" },
  { pattern: /\bDD_RUM\b/, what: "the RUM browser global" },
  { pattern: /\bDD_LOGS\b/, what: "the logs browser global" },
  { pattern: /\binitDatadog\w*/, what: "a Datadog SDK initializer" },
  { pattern: /datadoghq-browser-agent\.com/, what: "the RUM script CDN" },
  { pattern: /browser-intake-datadoghq/, what: "the logs intake host" },
  {
    pattern: /http-intake\.logs\.datadoghq/,
    what: "the sandbox telemetry intake host",
  },
  { pattern: /api\.datadoghq\.eu/, what: "the Datadog EU API host" },
  { pattern: /NEXT_PUBLIC_DATADOG_/, what: "a Datadog build-time variable" },
  { pattern: /VITE_DATADOG_/, what: "a Datadog build-time variable" },
  { pattern: /DATADOG_CLIENT_TOKEN/, what: "the Datadog client token" },
];

// Image builds are held to the browser build-time variables only: the Datadog
// agent image belongs to the infra leg (#389).
const IMAGE_BUILD_WIRING_PATTERNS: readonly WiringPattern[] = [
  { pattern: /NEXT_PUBLIC_DATADOG_/, what: "a Datadog build-time variable" },
  { pattern: /DATADOG_CLIENT_TOKEN/, what: "the Datadog client token" },
];

const CI_WIRING_PATTERNS: readonly WiringPattern[] = [
  ...IMAGE_BUILD_WIRING_PATTERNS,
  {
    pattern: /dd_client_token/i,
    what: "the Datadog client-token secret or input",
  },
  { pattern: /DD_API_KEY/, what: "the Datadog API-key secret" },
  { pattern: /datadog-ci/, what: "the Datadog CLI (sourcemap upload)" },
];

const BROWSER_PACKAGES = [
  "front",
  "front-spa",
  "extension",
  "marketing",
  "sparkle",
];
const PACKAGE_DEPENDENCY_SECTIONS = [
  "dependencies",
  "devDependencies",
  "peerDependencies",
  "optionalDependencies",
];

function isSourceFile(name: string): boolean {
  return SOURCE_EXTENSIONS.has(path.extname(name));
}

function isYamlFile(name: string): boolean {
  return name.endsWith(".yml") || name.endsWith(".yaml");
}

function collectFiles(root: string, keep: (name: string) => boolean): string[] {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const entryPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!SKIPPED_DIR_NAMES.has(entry.name)) {
          walk(entryPath);
        }
        continue;
      }
      if (entry.isFile() && entryPath !== GUARD_FILE && keep(entry.name)) {
        files.push(entryPath);
      }
    }
  };
  walk(root);
  return files;
}

function wiringIn(
  line: string,
  patterns: readonly WiringPattern[]
): string | null {
  for (const { pattern, what } of patterns) {
    if (pattern.test(line)) {
      return what;
    }
  }
  return null;
}

// Every hit as "<file relative to the repo root>:<line> — <what>: <line text>".
function findWiring(
  files: string[],
  patterns: readonly WiringPattern[]
): string[] {
  const findings: string[] = [];
  for (const file of files) {
    const lines = fs.readFileSync(file, "utf8").split("\n");
    for (const [index, line] of lines.entries()) {
      const what = wiringIn(line, patterns);
      if (what !== null) {
        findings.push(
          `${path.relative(REPO_ROOT, file)}:${index + 1} — ${what}: ${line.trim().slice(0, 120)}`
        );
      }
    }
  }
  return findings;
}

describe("Datadog wiring guard (epic #386)", () => {
  it("no browser package depends on a Datadog SDK", () => {
    for (const dir of BROWSER_PACKAGES) {
      const packageJson = JSON.parse(
        fs.readFileSync(path.join(REPO_ROOT, dir, "package.json"), "utf8")
      );
      for (const section of PACKAGE_DEPENDENCY_SECTIONS) {
        const datadogDependencies = Object.keys(
          packageJson[section] ?? {}
        ).filter((name: string) => name.startsWith("@datadog/"));
        expect(datadogDependencies, `${dir}/package.json ${section}`).toEqual(
          []
        );
      }
    }
    const lockfile = fs.readFileSync(
      path.join(REPO_ROOT, "package-lock.json"),
      "utf8"
    );
    expect(lockfile.includes('"node_modules/@datadog/')).toBe(false);
  });

  it("sources carry no Datadog wiring", () => {
    const sourceFiles = SOURCE_TREES.flatMap((tree) =>
      collectFiles(path.join(REPO_ROOT, tree), isSourceFile)
    );
    expect(findWiring(sourceFiles, SOURCE_WIRING_PATTERNS)).toEqual([]);
  });

  it("workflows, actions and image builds carry no Datadog configuration", () => {
    const workflowFiles = collectFiles(
      path.join(REPO_ROOT, ".github", "workflows"),
      isYamlFile
    );
    const actionFiles = collectFiles(
      path.join(REPO_ROOT, ".github", "actions"),
      isYamlFile
    );
    const dockerfiles = fs
      .readdirSync(path.join(REPO_ROOT, "dockerfiles"))
      .filter((name) => name.endsWith(".Dockerfile"))
      .map((name) => path.join(REPO_ROOT, "dockerfiles", name));

    expect(
      findWiring([...workflowFiles, ...actionFiles], CI_WIRING_PATTERNS)
    ).toEqual([]);
    expect(findWiring(dockerfiles, IMAGE_BUILD_WIRING_PATTERNS)).toEqual([]);
  });

  it("the SPA loads no remote script and the extension manifests allow no Datadog host", () => {
    // A remote <script src> is how the RUM loader came in; the SPA's own
    // module and its inline snippets stay allowed.
    const indexHtml = fs.readFileSync(
      path.join(REPO_ROOT, "front-spa", "index.html"),
      "utf8"
    );
    expect(
      indexHtml.match(/<script\b[^>]*\bsrc\s*=\s*["']https?:/i)
    ).toBeNull();

    const manifestFiles = collectFiles(
      path.join(REPO_ROOT, "extension", "platforms"),
      (name) => name.startsWith("manifest.") && name.endsWith(".json")
    );
    expect(
      findWiring(manifestFiles, [
        { pattern: /datadoghq/i, what: "a Datadog host" },
      ])
    ).toEqual([]);
  });

  it("guard unit: wiring is flagged, vendor-name content is not", () => {
    const wiring = [
      'import { datadogLogs } from "@datadog/browser-logs";',
      '<script src="https://www.datadoghq-browser-agent.com/eu1/v6/datadog-rum.js"></script>',
      "NEXT_PUBLIC_DATADOG_CLIENT_TOKEN",
    ];
    for (const line of wiring) {
      expect(wiringIn(line, SOURCE_WIRING_PATTERNS), line).not.toBeNull();
    }

    const content = [
      'url: "https://mcp.datadoghq.eu/api/unstable/mcp-server/mcp"',
      "https://app.datadoghq.eu/logs?query=service%3Acore",
      'className="dd-privacy-mask flex flex-col"',
    ];
    for (const line of content) {
      expect(wiringIn(line, SOURCE_WIRING_PATTERNS), line).toBeNull();
    }
  });
});
