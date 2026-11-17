#!/usr/bin/env node
// Uday docs site generator.
//
// Builds the static docs site from docs/content into docs/dist:
//   - HTML pages (clean URLs: <slug>/index.html)
//   - machine-readable layer: /llms.txt + a .md copy of every page
//   - search index (client-side substring search)
//   - branding tripwire: the build FAILS if the upstream brand identifier
//     leaks into any content page (same pattern family as the product's
//     branding_guard.ts — the docs are model-visible once @uday-helper
//     grounds in them)
//   - internal link check: broken relative links fail the build
//
// Usage: node docs/build.mjs   (run from the repo root)
// Zero dependencies beyond the repo's root node_modules (marked).

import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { marked } from "marked";
import { SECTIONS, SITE } from "./docs.config.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONTENT_DIR = path.join(__dirname, "content");
const THEME_DIR = path.join(__dirname, "theme");
const DIST_DIR = path.join(__dirname, "dist");

// ---------------------------------------------------------------------------
// Branding tripwire — mirrors DUST_IDENTIFIER_PATTERN from
// front/lib/api/assistant/branding_guard.ts (word or kebab/snake prefix,
// case-insensitive; "dust.tt" and "dust-*" tokens are both caught).
const DUST_IDENTIFIER_PATTERN = /\bdust\b|dust[-_]/i;

// Sanctioned occurrences live in docs/brand-allowlist.json (id + match +
// reason, same contract as the product allowlist). Currently empty.
const ALLOWLIST_PATH = path.join(__dirname, "brand-allowlist.json");
const allowlist = fs.existsSync(ALLOWLIST_PATH)
  ? JSON.parse(fs.readFileSync(ALLOWLIST_PATH, "utf8"))
  : [];

function brandCheck(relPath, raw) {
  let text = raw;
  for (const entry of allowlist) {
    text = text.split(entry.match).join(" ");
  }
  const m = text.match(DUST_IDENTIFIER_PATTERN);
  if (m) {
    throw new Error(
      `[brand-guard] ${relPath}: upstream-brand identifier "${m[0]}" found. ` +
        `Rewrite the sentence, or add a sanctioned allowlist entry in docs/brand-allowlist.json.`
    );
  }
}

// ---------------------------------------------------------------------------
// Frontmatter parsing: `---\nkey: value\n---`
function parseFrontmatter(raw) {
  const fm = { title: null, description: null, order: null };
  let body = raw;
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (match) {
    body = raw.slice(match[0].length);
    for (const line of match[1].split(/\r?\n/)) {
      const kv = line.match(/^([a-zA-Z]+):\s*(.*)$/);
      if (!kv) continue;
      const value = kv[2].replace(/^["']|["']$/g, "").trim();
      if (kv[1] === "order") fm.order = Number(value);
      else fm[kv[1]] = value;
    }
  }
  return { fm, body };
}

// ---------------------------------------------------------------------------
// Callouts: :::note Optional Title ... ::: → styled callout divs.
// Inner content is rendered as markdown before embedding.
const CALLOUT_DEFAULT_TITLES = {
  note: "Note",
  tip: "Tip",
  warning: "Warning",
  caution: "Caution",
};

function escapeHtml(s) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderCallouts(md) {
  return md.replace(
    /:::(note|tip|warning|caution)[ \t]*(.*)\n([\s\S]*?)\n:::[ \t]*(?:\n|$)/g,
    (_all, type, titleRest, inner) => {
      const title = titleRest.trim() || CALLOUT_DEFAULT_TITLES[type];
      const innerHtml = marked.parse(inner.trim());
      return `<div class="callout callout-${type}">\n<p class="callout-title">${escapeHtml(
        title
      )}</p>\n${innerHtml}\n</div>\n`;
    }
  );
}

// ---------------------------------------------------------------------------
// Heading anchors: slugify h1-h4, add stable ids + permalink markers.
// Collisions get a -1, -2 suffix (GitHub convention).
function slugify(text) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function addHeadingAnchors(html, usedSlugs) {
  return html.replace(
    /<h([1-4])>([\s\S]*?)<\/h\1>/g,
    (_all, level, inner) => {
      const text = inner.replace(/<[^>]+>/g, "").trim();
      let slug = slugify(text) || "section";
      let n = 1;
      while (usedSlugs.has(slug)) {
        slug = `${slugify(text) || "section"}-${n++}`;
      }
      usedSlugs.add(slug);
      return `<h${level} id="${slug}">${inner}<a class="anchor" href="#${slug}" aria-label="Link to this section">#</a></h${level}>`;
    }
  );
}

// ---------------------------------------------------------------------------
// Content tree loading
function walk(dir, prefix = "") {
  const entries = [];
  for (const name of fs.readdirSync(dir).sort()) {
    const full = path.join(dir, name);
    const rel = prefix ? `${prefix}/${name}` : name;
    if (fs.statSync(full).isDirectory()) {
      entries.push(...walk(full, rel));
    } else if (name.endsWith(".md")) {
      entries.push({ rel: rel.replace(/\.md$/, ""), full });
    }
  }
  return entries;
}

function loadPages() {
  const files = walk(CONTENT_DIR);
  const pages = files.map(({ rel, full }) => {
    const raw = fs.readFileSync(full, "utf8");
    const { fm, body } = parseFrontmatter(raw);
    if (!fm.title) {
      throw new Error(`[content] ${rel}: missing frontmatter "title"`);
    }
    return {
      rel, // e.g. "start/what-is-uday"
      slug: rel === "index" ? "" : rel,
      title: fm.title,
      description: fm.description || "",
      order: fm.order,
      raw,
      body,
    };
  });
  return pages;
}

// ---------------------------------------------------------------------------
// Nav: sections in configured order; pages sorted by (order, path); dirs
// nested two levels deep max. Sections without pages are skipped.
function buildNav(pages) {
  const nav = [];
  for (const section of SECTIONS) {
    const sectionPages = pages.filter((p) => p.slug.startsWith(`${section.dir}/`));
    if (sectionPages.length === 0) continue;
    nav.push({
      title: section.title,
      icon: section.icon,
      dir: section.dir,
      children: sortPages(sectionPages).map((p) => ({
        title: p.title,
        url: pageUrl(p),
        rel: p.rel,
        depth: p.slug.split("/").length,
      })),
    });
  }
  return nav;
}

function sortPages(sectionPages) {
  // Pages representing a section index (e.g. tools/index.md) float first.
  return [...sectionPages].sort((a, b) => {
    const aIndex = a.slug.endsWith("/index") ? -1 : 0;
    const bIndex = b.slug.endsWith("/index") ? -1 : 0;
    if (aIndex !== bIndex) return aIndex - bIndex;
    const ao = a.order ?? 100;
    const bo = b.order ?? 100;
    if (ao !== bo) return ao - bo;
    return a.slug.localeCompare(b.slug);
  });
}

function pageUrl(page) {
  if (page.slug === "") return `${SITE.basePath}/`;
  if (page.slug.endsWith("/index")) return `${SITE.basePath}/${page.slug.slice(0, -"/index".length)}/`;
  return `${SITE.basePath}/${page.slug}/`;
}

// ---------------------------------------------------------------------------
// Link checking: every relative markdown link must resolve to a page or an
// asset that the build emits. Relative links in content are written WITHOUT
// extension and WITHOUT trailing slash (e.g. ../tools/gmail).
function checkLinks(pages) {
  const pageSlugs = new Set(pages.map((p) => p.slug.replace(/\/index$/, "")));
  // Assets the build emits that pages may link to.
  const assetRels = new Set(["llms.txt", "search-index", "uday-docs.css", "uday-docs.js"]);
  const errors = [];
  // Skip image syntax ![alt](src) — assets ship alongside pages, not as pages.
  const linkRe = /(?<!\!)\[[^\]]*\]\(([^)]+)\)/g;

  for (const page of pages) {
    const dir = path.posix.dirname(page.rel === "index" ? "" : page.rel);
    for (const m of page.body.matchAll(linkRe)) {
      let target = m[1].split("#")[0];
      if (!target || /^[a-z]+:\/\//.test(target) || target.startsWith("mailto:") || target.startsWith("#")) {
        continue;
      }
      const resolved =
        target.startsWith("/")
          ? target.replace(/^\//, "").replace(/\/$/, "")
          : path.posix.normalize(dir === "." ? target : `${dir}/${target}`);
      if (!pageSlugs.has(resolved) && !assetRels.has(resolved)) {
        errors.push(`[links] ${page.rel}: broken link "${m[1]}" (resolved: ${resolved})`);
      }
    }
  }
  return errors;
}

// ---------------------------------------------------------------------------
// HTML rendering
function renderLayout({ page, nav, activeUrl, prev, next, bodyHtml }) {
  const canonical = `${SITE.baseUrl}${pageUrl(page)}`;
  const navHtml = nav
    .map((section) => {
      const links = section.children
        .map((child) => {
          const active = child.url === activeUrl ? ' class="active"' : "";
          return `<a href="${child.url}"${active}>${escapeHtml(child.title)}</a>`;
        })
        .join("\n");
      return `<div class="nav-section">
<div class="nav-section-title">${section.icon} ${escapeHtml(section.title)}</div>
${links}
</div>`;
    })
    .join("\n");

  const crumb =
    page.slug === ""
      ? ""
      : `<div class="breadcrumb"><a href="${SITE.basePath}/">Docs</a> › ${escapeHtml(page.title)}</div>`;

  const pager = [prev, next]
    .map((p, i) =>
      p
        ? `<a class="pager-${i === 0 ? "prev" : "next"}" href="${pageUrl(p)}">${i === 0 ? "← " : ""}${escapeHtml(p.title)}${i === 1 ? " →" : ""}</a>`
        : "<span></span>"
    )
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(page.title)} · ${SITE.productName} Docs</title>
<meta name="description" content="${escapeHtml(page.description || SITE.llmsDescription)}">
<link rel="canonical" href="${canonical}">
<link rel="stylesheet" href="${SITE.basePath}/uday-docs.css">
</head>
<body data-base="${SITE.basePath}">
<div class="layout">
<header class="topbar">
<a class="brand" href="${SITE.basePath}/"><span class="brand-mark">◉</span> ${SITE.productName} <span class="brand-sub">Docs</span></a>
<input id="search" type="search" placeholder="Search docs… (⇧K)" autocomplete="off">
<button id="theme-toggle" title="Toggle theme" aria-label="Toggle theme">◐</button>
</header>
<aside class="sidebar">
<nav id="nav">
${navHtml}
</nav>
<div class="sidebar-footer">
<a href="${SITE.basePath}/llms.txt">llms.txt</a> · <a href="${SITE.basePath}/support/">Support</a>
</div>
</aside>
<main class="content" id="content">
${crumb}
<article>
${bodyHtml}
</article>
<div class="pager">${pager}</div>
</main>
</div>
<div id="search-results" hidden></div>
<script src="${SITE.basePath}/uday-docs.js" defer></script>
</body>
</html>
`;
}

// ---------------------------------------------------------------------------
// Build
function build() {
  const pages = loadPages();
  const nav = buildNav(pages);
  const flatOrder = nav.flatMap((s) => s.children.map((c) => pages.find((p) => pageUrl(p) === c.url)));

  // 1. Brand scan every page.
  for (const page of pages) brandCheck(page.rel, page.raw);

  // 2. Link check. Default fails the build; `--wip` (content authoring
  // mode) downgrades broken links to warnings so sections can be written
  // incrementally against forward references.
  const wip = process.argv.includes("--wip");
  const linkErrors = checkLinks(pages);
  if (linkErrors.length) {
    if (wip) {
      console.warn(`[links] ${linkErrors.length} unresolved (wip mode):\n${linkErrors.join("\n")}`);
    } else {
      throw new Error(`Build failed:\n${linkErrors.join("\n")}`);
    }
  }

  // 3. Clean dist.
  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });

  // 4. Theme assets.
  for (const f of fs.readdirSync(THEME_DIR)) {
    fs.copyFileSync(path.join(THEME_DIR, f), path.join(DIST_DIR, f));
  }

  // 5. .htaccess (self-contained for the /docs path on shared Apache).
  fs.writeFileSync(path.join(DIST_DIR, ".htaccess"), HTACCESS);

  const searchIndex = [];

  for (const page of pages) {
    const withCallouts = renderCallouts(page.body);
    const bodyHtml0 = marked.parse(withCallouts, { gfm: true });
    const usedSlugs = new Set();
    const bodyHtml = addHeadingAnchors(bodyHtml0, usedSlugs);

    const idx = flatOrder.indexOf(page);
    const prev = idx > 0 ? flatOrder[idx - 1] : null;
    const next = idx >= 0 && idx < flatOrder.length - 1 ? flatOrder[idx + 1] : null;
    const activeUrl = pageUrl(page);

    // HTML page at <clean-url>/index.html. A section hub authored as
    // <section>/index.md must land at <section>/index.html (its canonical
    // URL is <section>/), NOT <section>/index/index.html.
    const fileSlug = page.slug.endsWith("/index")
      ? page.slug.slice(0, -"/index".length)
      : page.slug;
    const htmlDir = page.slug === "" ? DIST_DIR : path.join(DIST_DIR, fileSlug);
    fs.mkdirSync(htmlDir, { recursive: true });
    fs.writeFileSync(
      path.join(htmlDir, "index.html"),
      renderLayout({ page, nav, activeUrl, prev, next, bodyHtml })
    );

    // .md copy at <clean-url>.md — the machine-readable export. Relative links
    // gain a .md suffix so fetchers chain through markdown space.
    const mdOut = page.body.replace(/(?<!\!)(\]\()([^)\s]+)(\))/g, (all, open, target, close) => {
      if (/^[a-z]+:\/\//.test(target) || target.startsWith("mailto:") || target.startsWith("#")) {
        return all;
      }
      return `${open}${target}.md${close}`;
    });
    const hasH1 = /^#\s/m.test(page.body);
    fs.writeFileSync(
      path.join(DIST_DIR, `${page.slug === "" ? "index" : fileSlug}.md`),
      `${hasH1 ? "" : `# ${page.title}\n\n`}${mdOut.trim()}\n`
    );

    // Search index entry.
    const headings = [...bodyHtml.matchAll(/<h[23] id="([^"]+)">([\s\S]*?)<a class="anchor"/g)].map(
      (m) => ({ id: m[1], text: m[2].replace(/<[^>]+>/g, "").trim() })
    );
    searchIndex.push({
      url: activeUrl,
      title: page.title,
      description: page.description,
      headings,
      text: page.body.toLowerCase().replace(/[^a-z0-9\s]/g, " "),
    });
  }

  // 6. llms.txt — the machine-readable index (dust's proven pattern).
  const llmsLines = [
    `# ${SITE.productName} Docs`,
    "",
    `> ${SITE.llmsDescription}`,
    "",
    `Base URL: ${SITE.baseUrl}${SITE.basePath}`,
    "",
    "Every page is also served as clean Markdown by appending `.md` to its URL.",
    "",
  ];
  for (const section of nav) {
    llmsLines.push(`## ${section.title}`, "");
    for (const child of section.children) {
      const page = pages.find((p) => pageUrl(p) === child.url);
      llmsLines.push(`- [${page.title}](${SITE.baseUrl}${child.url}): ${page.description}`);
    }
    llmsLines.push("");
  }
  fs.writeFileSync(path.join(DIST_DIR, "llms.txt"), llmsLines.join("\n"));

  // 7. Search index.
  fs.writeFileSync(
    path.join(DIST_DIR, "search-index.json"),
    JSON.stringify(searchIndex)
  );

  const htmlCount = pages.length;
  console.log(
    `docs build OK: ${htmlCount} pages, ${nav.length} sections, llms.txt + ${htmlCount} .md exports, brand-scan clean`
  );
}

const HTACCESS = `# Uday docs — self-contained rules for the /docs path.
# A child .htaccess with RewriteEngine On owns rewriting for its subtree,
# so the SPA fallback in the site root does not apply here.
Options -MultiViews
DirectoryIndex index.html

# Machine-readable layer: serve .md and .txt as plain text.
<FilesMatch "\\.(md|txt)$">
  ForceType 'text/plain; charset=utf-8'
</FilesMatch>

RewriteEngine On

# Real files and directories serve directly (covers .md, llms.txt, assets).
RewriteCond %{REQUEST_FILENAME} -f [OR]
RewriteCond %{REQUEST_FILENAME} -d
RewriteRule ^ - [L]

# Extensionless page paths get their trailing slash (→ DirectoryIndex).
RewriteRule ^([^.]+[^/])$ $1/ [R=301,L]
`;

build();
