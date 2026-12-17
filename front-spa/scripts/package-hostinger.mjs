#!/usr/bin/env node
// Build the Hostinger upload package for the app SPA — and refuse to produce a bad one.
//
//   node front-spa/scripts/package-hostinger.mjs [--out <dir>] [--env-file <file>] [--root-env <file>] [--skip-build]
//
// --root-env is needed from a fresh worktree: the key file is untracked and lives only in the main checkout.
//
// Why this exists: the Hostinger package was built by hand, and two mistakes were easy to
// make and impossible to see afterwards.
//
// 1. "Production" builds bundled React's DEVELOPMENT runtime. Vite follows an already-set
//    NODE_ENV over the build mode, and sourcing the repo's root .env to pick up the
//    Virtuoso key also exports NODE_ENV=development. Result: dev warnings, about 13,000
//    jsxDEV calls carrying absolute build paths into the bundle, ~12% more JavaScript.
//    So this script never sources anything: it reads the env files as data and hands the
//    build only the keys it needs. (vite.config.ts now also refuses that combination.)
// 2. The package shipped 200+ source-map files, i.e. the app's full source, because the
//    manual recipe skipped the "remove sourcemaps" step CI does after uploading them.
//
// Every check below is a hard failure: a package that fails one is not written.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const FRONT_SPA = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REPO = resolve(FRONT_SPA, "..");
const DIST = join(FRONT_SPA, "dist", "app");

// The only build-time key that lives in the repo's root .env rather than the tracked
// environment file. Listed by name on purpose: the root .env also holds local-dev values
// (localhost URLs, NODE_ENV=development) that must never reach a production build.
const ROOT_ENV_KEYS = ["NEXT_PUBLIC_VIRTUOSO_LICENSE_KEY"];

function parseArgs(argv) {
  const out = {
    envFile: join(REPO, ".github/configs/us-central1/.env.prossima"),
    rootEnv: join(REPO, ".env"),
    out: join(REPO, ".scratch"),
    skipBuild: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--skip-build") out.skipBuild = true;
    else if (a === "--out") out.out = resolve(argv[++i]);
    else if (a === "--env-file") out.envFile = resolve(argv[++i]);
    else if (a === "--root-env") out.rootEnv = resolve(argv[++i]);
    else if (a === "-h" || a === "--help") {
      console.log(readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").filter((l) => l.startsWith("//   ")).map((l) => l.slice(3)).join("\n"));
      process.exit(0);
    } else fail(`unknown argument: ${a}`);
  }
  return out;
}

function fail(message) {
  console.error(`\npackage-hostinger: REFUSED — ${message}\n`);
  process.exit(1);
}

// KEY=VALUE per line, comments and blanks skipped, optional matching quotes removed.
// Deliberately no shell semantics: no `export`, no expansion, no effect on this process.
function readEnvFile(path, label) {
  if (!existsSync(path)) fail(`${label} not found at ${path}`);
  const vars = {};
  for (const raw of readFileSync(path, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) fail(`${label}: cannot parse line: ${line}`);
    const key = line.slice(0, eq).replace(/^export\s+/, "").trim();
    let value = line.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    vars[key] = value;
  }
  return vars;
}

function walk(root, prefix = "") {
  const out = [];
  for (const entry of readdirSync(root)) {
    const abs = join(root, entry);
    const rel = prefix ? `${prefix}/${entry}` : entry;
    if (statSync(abs).isDirectory()) out.push(...walk(abs, rel));
    else out.push(rel);
  }
  return out.sort();
}

const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");
const git = (...args) => spawnSync("git", args, { cwd: REPO, encoding: "utf8" }).stdout.trim();

const args = parseArgs(process.argv.slice(2));
const envFile = readEnvFile(args.envFile, "environment file");
const rootEnv = existsSync(args.rootEnv) ? readEnvFile(args.rootEnv, "root env file") : {};

// ---- environment handed to the build -------------------------------------------------------
const buildEnv = {};
for (const key of ["PATH", "HOME", "LANG", "LC_ALL", "TMPDIR", "SSH_AUTH_SOCK"]) {
  if (process.env[key]) buildEnv[key] = process.env[key];
}
buildEnv.NODE_OPTIONS = process.env.NODE_OPTIONS ?? "--max-old-space-size=6144";
buildEnv.NODE_ENV = "production";

for (const [key, value] of Object.entries(envFile)) {
  if (key.startsWith("NEXT_PUBLIC_")) buildEnv[key] = value;
}
for (const key of ROOT_ENV_KEYS) {
  // An exported value wins, so the key can come from a CI secret instead of a file.
  if (process.env[key]) buildEnv[key] = process.env[key];
  else if (rootEnv[key]) buildEnv[key] = rootEnv[key];
  else fail(`${key} is missing: the app needs it at build time and it is in neither the environment nor ${args.rootEnv}`);
}
const apiUrl = envFile.NEXT_PUBLIC_UDAY_API_URL;
if (!apiUrl) fail("NEXT_PUBLIC_UDAY_API_URL is missing from the environment file: the app would call its own host instead of the API");
buildEnv.VITE_UDAY_API_URL = apiUrl;

// ---- build ----------------------------------------------------------------------------------
if (!args.skipBuild) {
  rmSync(DIST, { recursive: true, force: true });
  console.log("building (production mode, only the keys the build needs)…");
  const build = spawnSync("npm", ["run", "build:app"], { cwd: FRONT_SPA, env: buildEnv, stdio: "inherit" });
  if (build.status !== 0) fail(`the build exited with ${build.status ?? build.signal}`);
}
if (!existsSync(join(DIST, "index.html"))) fail(`no build output at ${DIST}`);

// ---- remove source maps (CI does the same after uploading them to the error tracker) ------
let removedMaps = 0;
let strippedReferences = 0;
for (const rel of walk(DIST)) {
  if (rel.endsWith(".map")) {
    rmSync(join(DIST, rel));
    removedMaps++;
  } else if (/\.(js|css)$/.test(rel)) {
    const before = readFileSync(join(DIST, rel), "utf8");
    const after = before
      .replace(/\n?\/\/[#@] sourceMappingURL=[^\n]*\n?/g, "\n")
      .replace(/\/\*[#@] sourceMappingURL=[^*]*\*\/\n?/g, "");
    if (after !== before) {
      writeFileSync(join(DIST, rel), after);
      strippedReferences++;
    }
  }
}

// ---- checks: each one refuses the package ---------------------------------------------------
const files = walk(DIST);
const js = files.filter((f) => f.startsWith("assets/") && f.endsWith(".js"));
const read = (rel) => readFileSync(join(DIST, rel), "utf8");
const problems = [];
const countIn = (re) => js.reduce((n, f) => n + (read(f).match(re)?.length ?? 0), 0);

if (files.some((f) => f.endsWith(".map"))) problems.push("source-map files are still present");
if (files.filter((f) => /\.(js|css)$/.test(f)).some((f) => read(f).includes("sourceMappingURL"))) {
  problems.push("a file still references a source map");
}
const devRuntime = countIn(/jsxDEV\(|Download the React DevTools|reactJsxDevRuntime_development/);
if (devRuntime > 0) problems.push(`${devRuntime} React development-runtime markers: this is not a production build`);
const buildPaths = countIn(/["'`](?:\/home\/|\/Users\/|\/github\/workspace\/)[A-Za-z0-9_.@-]+\//);
if (buildPaths > 0) problems.push(`${buildPaths} absolute build-machine paths inside the JavaScript`);
const upstreamBrand = /(?<![A-Za-z0-9_])dust(?![A-Za-z0-9_])|dust[-_]/i;
// The bundled code highlighter ships a syntax definition for an unrelated templating
// language that happens to be called "Dust"; it is not the product and is allowed there.
const highlighter = /^assets\/default-highlight-[^/]+\.js$/;
const brandHits = [];
for (const rel of files) {
  if (highlighter.test(rel) || !/\.(js|css|html|json|webmanifest|svg|txt|xml)$/.test(rel)) continue;
  if (upstreamBrand.test(read(rel))) brandHits.push(rel);
}
if (brandHits.length > 0) problems.push(`an upstream-brand token in: ${brandHits.join(", ")}`);
for (const shell of ["index.html", "email/index.html", "oauth/index.html", "share/index.html"]) {
  if (!existsSync(join(DIST, shell))) {
    problems.push(`missing entry shell ${shell}`);
    continue;
  }
  for (const [, ref] of read(shell).matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)) {
    if (!existsSync(join(DIST, ref.slice(1)))) problems.push(`${shell} references ${ref}, which is not in the package`);
  }
}
if (!js.some((f) => read(f).includes(`DEFAULT_URL="${apiUrl}"`))) problems.push(`the API address ${apiUrl} is not baked into the bundle`);
if (!js.some((f) => read(f).includes(buildEnv.NEXT_PUBLIC_VIRTUOSO_LICENSE_KEY))) problems.push("the Virtuoso license key is not baked into the bundle");
for (const [built, source] of [[".htaccess", "hostinger.htaccess"], ["_headers", "_headers"]]) {
  const a = join(DIST, built);
  const b = join(FRONT_SPA, source);
  if (!existsSync(a)) problems.push(`missing ${built}: without it every extensionless route 404s and the apex site stops routing`);
  else if (!existsSync(b) || sha256(readFileSync(a)) !== sha256(readFileSync(b))) {
    problems.push(`${built} differs from front-spa/${source}`);
  }
}
if (problems.length > 0) fail(problems.map((p) => `  - ${p}`).join("\n"));

// ---- package --------------------------------------------------------------------------------
const commit = git("rev-parse", "--short=10", "HEAD") || "unknown";
const dirty = git("status", "--porcelain", "--", "front", "front-spa", "sparkle", "sdks/js") !== "";
mkdirSync(args.out, { recursive: true });
const archive = join(args.out, `UPLOAD-ME-uday-${commit}${dirty ? "-dirty" : ""}-FLAT.tar.gz`);
rmSync(archive, { force: true });
const tar = spawnSync("tar", ["-czf", archive, "-C", DIST, "."], { encoding: "utf8" });
if (tar.status !== 0) fail(`tar failed: ${tar.stderr}`);
const archived = spawnSync("tar", ["-tzf", archive], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
  .stdout.split("\n").filter((e) => e && !e.endsWith("/"));
if (archived.length !== files.length) fail(`archive holds ${archived.length} files, the build has ${files.length}`);

console.log("\npackage written");
console.log(`  archive:        ${archive}`);
console.log(`  size:           ${(statSync(archive).size / 1e6).toFixed(1)} MB`);
console.log(`  commit:         ${commit}${dirty ? " (with uncommitted changes)" : ""}`);
console.log(`  files:          ${files.length} (${js.length} scripts)`);
console.log(`  source maps:    ${removedMaps} removed, ${strippedReferences} references cleaned`);
console.log(`  API address:    ${apiUrl}`);
console.log("  checks:         production React · no build paths · no upstream-brand token · entry shells · API address · license key · routing files");
console.log("\nUpload: extract the archive over public_html (it is flat — extraction is the deploy).");
