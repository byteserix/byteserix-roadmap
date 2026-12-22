import { stripMarkdownFormatting } from "./markdown";
import { renderThemeCssOverrides, resolveThemeConfig } from "./theme";
import type {
  ChangelogCategory,
  CompiledRoadmapDocument,
  ExportBundle,
  PhaseStatus,
  ThemeConfig,
} from "./types";

const CATEGORY_LABELS: Record<ChangelogCategory, string> = {
  added: "Added",
  changed: "Changed",
  fixed: "Fixed",
  decisions: "Decisions",
  notes: "Notes",
};

const STATUS_LABELS: Record<PhaseStatus, string> = {
  shipped: "Shipped",
  active: "Active",
  planned: "Planned",
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function sanitizeUrl(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("mailto:") ||
    trimmed.startsWith("/") ||
    trimmed.startsWith("#")
  ) {
    return trimmed;
  }
  return undefined;
}

function normalizeRepoSlug(repo: string | undefined): string | undefined {
  if (!repo) return undefined;
  const cleaned = repo
    .trim()
    .replace(/^https?:\/\/github\.com\//i, "")
    .replace(/\.git$/i, "")
    .replace(/^\/+|\/+$/g, "");
  return /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(cleaned) ? cleaned : undefined;
}

function formatRfc822Date(dateOrIso: string): string {
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(dateOrIso)
    ? `${dateOrIso}T00:00:00Z`
    : dateOrIso;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) {
    return "Mon, 21 Dec 2026 00:00:00 GMT";
  }
  return parsed.toUTCString();
}

function renderInlineHtml(text: string): string {
  const escaped = escapeHtml(text);
  return escaped
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*\n]+)\*/g, "<em>$1</em>");
}

function renderCommitBadge(sha: string, repoSlug: string | undefined): string {
  const safeSha = escapeHtml(sha);
  const shortSha = escapeHtml(sha.slice(0, 7));
  if (repoSlug) {
    const href = `https://github.com/${escapeHtml(repoSlug)}/commit/${safeSha}`;
    return `<a class="commit-pill" href="${href}" target="_blank" rel="noopener noreferrer">${shortSha}</a>`;
  }
  return `<code class="commit-pill">${shortSha}</code>`;
}

function collectAllCommits(doc: CompiledRoadmapDocument): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const phase of doc.phases) {
    for (const item of phase.items) {
      for (const sha of item.commits) {
        if (!seen.has(sha)) {
          seen.add(sha);
          out.push(sha);
        }
      }
    }
  }
  for (const entry of doc.changelog) {
    for (const sha of entry.commits) {
      if (!seen.has(sha)) {
        seen.add(sha);
        out.push(sha);
      }
    }
  }
  return out;
}

/**
 * Serializes a compiled roadmap document as formatted JSON.
 */
export function exportRoadmapJson(doc: CompiledRoadmapDocument): string {
  return JSON.stringify(doc, null, 2);
}

/**
 * Generates a self-contained, zero-external-script HTML5 roadmap page
 * styled in the ByteSerix Precision Workbench design system.
 */
export function exportStandaloneHtml(
  doc: CompiledRoadmapDocument,
  themeOverride?: Partial<ThemeConfig>,
): string {
  const theme = resolveThemeConfig(themeOverride ?? doc.meta.theme);
  const themeCss = renderThemeCssOverrides(theme);
  const repoSlug = normalizeRepoSlug(doc.meta.repo);
  const liveUrl = sanitizeUrl(doc.meta.liveUrl);
  const siteUrl = sanitizeUrl(doc.meta.siteUrl);
  const title = escapeHtml(doc.meta.title);
  const description = doc.meta.description ? escapeHtml(doc.meta.description) : "";

  const linksHtml: string[] = [];
  if (repoSlug) {
    linksHtml.push(
      `<a class="meta-link" href="https://github.com/${escapeHtml(repoSlug)}" target="_blank" rel="noopener noreferrer">GitHub: ${escapeHtml(repoSlug)}</a>`,
    );
  }
  if (liveUrl) {
    linksHtml.push(
      `<a class="meta-link" href="${escapeHtml(liveUrl)}" target="_blank" rel="noopener noreferrer">Live App</a>`,
    );
  }
  if (siteUrl && siteUrl !== liveUrl) {
    linksHtml.push(
      `<a class="meta-link" href="${escapeHtml(siteUrl)}" target="_blank" rel="noopener noreferrer">Website</a>`,
    );
  }

  const tagsHtml = doc.meta.tags
    .map((tag) => `<span class="tag-pill">${escapeHtml(tag)}</span>`)
    .join("");

  const phasesHtml = doc.phases
    .map((phase) => {
      const itemsHtml = phase.items
        .map((item) => {
          const state = item.done ? "done" : "open";
          const marker = item.done ? "&#10003;" : "";
          const commitsHtml =
            item.commits.length > 0
              ? `<span class="commit-list">${item.commits.map((sha) => renderCommitBadge(sha, repoSlug)).join("")}</span>`
              : "";
          return `<li class="task-row task-${state}" data-task="${state}">
            <span class="task-check" aria-hidden="true">${marker}</span>
            <span class="task-body">${renderInlineHtml(item.text)}${commitsHtml}</span>
          </li>`;
        })
        .join("\n");

      const milestoneHtml = phase.milestone
        ? `<div class="milestone"><strong>Milestone:</strong> ${renderInlineHtml(phase.milestone)}</div>`
        : "";

      const summaryHtml = phase.summary
        ? `<p class="phase-summary">${renderInlineHtml(phase.summary)}</p>`
        : "";

      return `<section class="phase-card" id="${escapeHtml(phase.id)}">
        <div class="phase-head">
          <div class="phase-title-row">
            <span class="phase-index">${escapeHtml(phase.index)}</span>
            <h2>${escapeHtml(phase.title)}</h2>
            <span class="status-badge status-${phase.status}">${STATUS_LABELS[phase.status]}</span>
          </div>
          <div class="phase-metrics tabular-nums">${phase.doneCount}/${phase.totalCount} &middot; ${phase.progressPercent}%</div>
        </div>
        <div class="progress-track" role="progressbar" aria-valuenow="${phase.progressPercent}" aria-valuemin="0" aria-valuemax="100">
          <div class="progress-fill status-bg-${phase.status}" style="width: ${phase.progressPercent}%"></div>
        </div>
        ${summaryHtml}
        <ul class="task-list">
          ${itemsHtml}
        </ul>
        ${milestoneHtml}
      </section>`;
    })
    .join("\n");

  const changelogHtml = doc.changelog
    .map((entry) => {
      const sectionsHtml = entry.sections
        .map((section) => {
          const bullets = section.items
            .map((item) => {
              const commitsHtml =
                item.commits.length > 0
                  ? `<span class="commit-list">${item.commits.map((sha) => renderCommitBadge(sha, repoSlug)).join("")}</span>`
                  : "";
              return `<li class="cl-item">${renderInlineHtml(item.text)}${commitsHtml}</li>`;
            })
            .join("\n");
          return `<div class="cl-section">
            <div class="cl-section-head">
              <span class="cat-badge cat-${section.category}">${CATEGORY_LABELS[section.category]}</span>
              <h4>${escapeHtml(section.title)}</h4>
            </div>
            <ul class="cl-list">${bullets}</ul>
          </div>`;
        })
        .join("\n");

      const entrySummary = entry.summary
        ? `<p class="cl-summary">${renderInlineHtml(entry.summary)}</p>`
        : "";

      return `<article class="cl-card" id="${escapeHtml(entry.id)}">
        <header class="cl-head">
          <time class="cl-date tabular-nums" datetime="${escapeHtml(entry.date)}">${escapeHtml(entry.date)}</time>
          <h3>${escapeHtml(entry.title)}</h3>
        </header>
        ${entrySummary}
        ${sectionsHtml}
      </article>`;
    })
    .join("\n");

  const changelogSection =
    doc.changelog.length > 0
      ? `<section class="section-block" id="changelog">
          <div class="section-header">
            <h2>Changelog</h2>
            <span class="section-count tabular-nums">${doc.changelog.length} ${doc.changelog.length === 1 ? "entry" : "entries"}</span>
          </div>
          ${changelogHtml}
        </section>`
      : "";

  const generatedDate = escapeHtml(doc.generatedAt.slice(0, 10));

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title} — RoadPress</title>
  ${description ? `<meta name="description" content="${description}" />` : ""}
  <style>
    :root {
      color-scheme: light;
      --bg: #F5F4F0;
      --surface: #FFFFFF;
      --surface-subtle: #ECEAE3;
      --border: #DCD9D0;
      --border-strong: #B8B3A6;
      --ink: #141413;
      --ink-secondary: #57554F;
      --ink-muted: #8A867C;
      --accent: #E04F16;
      --accent-soft: rgba(224, 79, 22, 0.10);
      --ok: #15803D;
      --ok-soft: rgba(21, 128, 61, 0.12);
      --warn: #B45309;
      --warn-soft: rgba(180, 83, 9, 0.12);
      --info: #1D4ED8;
      --info-soft: rgba(29, 78, 216, 0.12);
      --font-display: "Space Grotesk", ui-sans-serif, system-ui, -apple-system, sans-serif;
      --font-sans: "IBM Plex Sans", ui-sans-serif, system-ui, -apple-system, sans-serif;
      --font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    }
    html.dark {
      color-scheme: dark;
      --bg: #0E0F11;
      --surface: #15171A;
      --surface-subtle: #1C1F24;
      --border: #282C33;
      --border-strong: #3B414C;
      --ink: #F2F1ED;
      --ink-secondary: #A1A09A;
      --ink-muted: #6C6B66;
      --accent: #F25F29;
      --accent-soft: rgba(242, 95, 41, 0.14);
      --ok: #22C55E;
      --ok-soft: rgba(34, 197, 94, 0.14);
      --warn: #F59E0B;
      --warn-soft: rgba(245, 158, 11, 0.14);
      --info: #60A5FA;
      --info-soft: rgba(96, 165, 250, 0.14);
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: var(--bg);
      color: var(--ink);
      font-family: var(--font-sans);
      line-height: 1.55;
      -webkit-font-smoothing: antialiased;
    }
    .tabular-nums { font-variant-numeric: tabular-nums; }
    .topbar {
      border-bottom: 1px solid var(--border);
      background: var(--surface);
      background-image:
        linear-gradient(to right, var(--border) 1px, transparent 1px),
        linear-gradient(to bottom, var(--border) 1px, transparent 1px);
      background-size: 32px 32px;
    }
    .container {
      max-width: 960px;
      margin: 0 auto;
      padding: 0 20px;
    }
    .topbar-inner {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      padding: 14px 20px;
      background: var(--surface);
      border-left: 1px solid var(--border);
      border-right: 1px solid var(--border);
    }
    .brand {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-family: var(--font-mono);
      font-size: 12px;
      font-weight: 600;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: var(--ink);
    }
    .brand-dot {
      width: 8px;
      height: 8px;
      background: var(--accent);
      display: inline-block;
    }
    .controls {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }
    .btn {
      font-family: var(--font-mono);
      font-size: 11px;
      font-weight: 500;
      padding: 6px 10px;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--ink-secondary);
      cursor: pointer;
      border-radius: 4px;
    }
    .btn:hover { border-color: var(--border-strong); color: var(--ink); }
    .btn.active {
      background: var(--ink);
      color: var(--surface);
      border-color: var(--ink);
    }
    .hero {
      padding: 36px 20px 28px;
      border-left: 1px solid var(--border);
      border-right: 1px solid var(--border);
      background: var(--surface);
    }
    .hero h1 {
      margin: 0 0 10px;
      font-family: var(--font-display);
      font-size: clamp(1.6rem, 3vw, 2.25rem);
      line-height: 1.15;
      letter-spacing: -0.02em;
    }
    .hero-desc {
      margin: 0 0 16px;
      color: var(--ink-secondary);
      max-width: 68ch;
      font-size: 0.98rem;
    }
    .meta-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      font-family: var(--font-mono);
      font-size: 12px;
    }
    .meta-link {
      color: var(--accent);
      text-decoration: none;
      border-bottom: 1px solid transparent;
    }
    .meta-link:hover { border-bottom-color: var(--accent); }
    .tag-pill {
      background: var(--surface-subtle);
      border: 1px solid var(--border);
      color: var(--ink-secondary);
      padding: 2px 8px;
      border-radius: 3px;
      font-size: 11px;
      font-family: var(--font-mono);
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      border: 1px solid var(--border);
      background: var(--surface);
      margin-top: 24px;
    }
    .kpi {
      padding: 16px;
      border-right: 1px solid var(--border);
      border-bottom: 1px solid var(--border);
    }
    .kpi-label {
      font-family: var(--font-mono);
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--ink-muted);
    }
    .kpi-value {
      margin-top: 4px;
      font-family: var(--font-display);
      font-size: 1.5rem;
      font-weight: 600;
      color: var(--ink);
    }
    main { padding: 28px 0 64px; }
    .section-block { margin-top: 36px; }
    .section-header {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      margin-bottom: 14px;
    }
    .section-header h2 {
      margin: 0;
      font-family: var(--font-display);
      font-size: 1.25rem;
    }
    .section-count {
      font-family: var(--font-mono);
      font-size: 12px;
      color: var(--ink-muted);
    }
    .filter-bar {
      display: inline-flex;
      gap: 6px;
    }
    .phase-card, .cl-card {
      background: var(--surface);
      border: 1px solid var(--border);
      padding: 20px;
      margin-bottom: 16px;
    }
    .phase-head {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }
    .phase-title-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
    }
    .phase-index {
      font-family: var(--font-mono);
      font-size: 12px;
      font-weight: 600;
      color: var(--ink-muted);
      background: var(--surface-subtle);
      border: 1px solid var(--border);
      padding: 2px 7px;
      border-radius: 3px;
    }
    .phase-head h2 {
      margin: 0;
      font-family: var(--font-display);
      font-size: 1.15rem;
    }
    .phase-metrics {
      font-family: var(--font-mono);
      font-size: 12px;
      color: var(--ink-secondary);
    }
    .status-badge {
      font-family: var(--font-mono);
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      padding: 2px 8px;
      border-radius: 3px;
    }
    .status-shipped { background: var(--ok-soft); color: var(--ok); }
    .status-active { background: var(--accent-soft); color: var(--accent); }
    .status-planned { background: var(--surface-subtle); color: var(--ink-secondary); }
    .progress-track {
      height: 5px;
      background: var(--surface-subtle);
      margin: 14px 0;
      overflow: hidden;
    }
    .progress-fill { height: 100%; }
    .status-bg-shipped { background: var(--ok); }
    .status-bg-active { background: var(--accent); }
    .status-bg-planned { background: var(--ink-muted); }
    .phase-summary, .cl-summary {
      margin: 0 0 14px;
      color: var(--ink-secondary);
      font-size: 0.92rem;
    }
    .task-list {
      list-style: none;
      margin: 0;
      padding: 0;
      border-top: 1px solid var(--border);
    }
    .task-row {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 9px 0;
      border-bottom: 1px solid var(--border);
      font-size: 0.93rem;
    }
    .task-row.hidden { display: none; }
    .task-check {
      flex: 0 0 18px;
      height: 18px;
      margin-top: 2px;
      border: 1px solid var(--border-strong);
      border-radius: 3px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 11px;
      line-height: 1;
      color: var(--surface);
      background: var(--surface);
    }
    .task-done .task-check {
      background: var(--ok);
      border-color: var(--ok);
    }
    .task-done .task-body { color: var(--ink-secondary); }
    .task-body { flex: 1; min-width: 0; }
    code {
      font-family: var(--font-mono);
      font-size: 0.85em;
      background: var(--surface-subtle);
      border: 1px solid var(--border);
      padding: 1px 5px;
      border-radius: 3px;
    }
    .commit-list {
      display: inline-flex;
      flex-wrap: wrap;
      gap: 5px;
      margin-left: 8px;
      vertical-align: middle;
    }
    .commit-pill {
      font-family: var(--font-mono);
      font-size: 11px;
      padding: 1px 6px;
      background: var(--surface-subtle);
      border: 1px solid var(--border);
      color: var(--ink-secondary);
      text-decoration: none;
      border-radius: 3px;
    }
    a.commit-pill:hover {
      border-color: var(--accent);
      color: var(--accent);
    }
    .milestone {
      margin-top: 14px;
      padding: 10px 12px;
      background: var(--surface-subtle);
      border-left: 3px solid var(--accent);
      font-size: 0.88rem;
      color: var(--ink-secondary);
    }
    .cl-head {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 12px;
      padding-bottom: 12px;
      border-bottom: 1px solid var(--border);
      margin-bottom: 14px;
    }
    .cl-date {
      font-family: var(--font-mono);
      font-size: 12px;
      font-weight: 600;
      color: var(--accent);
    }
    .cl-head h3 {
      margin: 0;
      font-family: var(--font-display);
      font-size: 1.1rem;
    }
    .cl-section { margin-top: 14px; }
    .cl-section-head {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 8px;
    }
    .cl-section-head h4 {
      margin: 0;
      font-size: 0.92rem;
      font-weight: 600;
    }
    .cat-badge {
      font-family: var(--font-mono);
      font-size: 10px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      padding: 2px 6px;
      border-radius: 3px;
    }
    .cat-added { background: var(--ok-soft); color: var(--ok); }
    .cat-changed { background: var(--info-soft); color: var(--info); }
    .cat-fixed { background: var(--warn-soft); color: var(--warn); }
    .cat-decisions { background: var(--accent-soft); color: var(--accent); }
    .cat-notes { background: var(--surface-subtle); color: var(--ink-secondary); }
    .cl-list {
      margin: 0;
      padding-left: 20px;
      font-size: 0.92rem;
    }
    .cl-item { margin-bottom: 6px; }
    footer {
      border-top: 1px solid var(--border);
      padding: 20px 0 40px;
      font-family: var(--font-mono);
      font-size: 11px;
      color: var(--ink-muted);
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
    }
    ${themeCss}
  </style>
</head>
<body>
  <header class="topbar">
    <div class="container">
      <div class="topbar-inner">
        <div class="brand"><span class="brand-dot"></span>RoadPress</div>
        <div class="controls">
          <button type="button" class="btn" id="theme-toggle" aria-label="Toggle color theme">Theme: Light</button>
        </div>
      </div>
      <div class="hero">
        <h1>${title}${doc.meta.version ? ` <span class="tag-pill">v${escapeHtml(doc.meta.version.replace(/^v/, ""))}</span>` : ""}</h1>
        ${description ? `<p class="hero-desc">${description}</p>` : ""}
        <div class="meta-row">
          ${linksHtml.join("<span>&middot;</span>")}
          ${tagsHtml}
        </div>
      </div>
    </div>
  </header>

  <main class="container">
    <div class="kpi-grid">
      <div class="kpi">
        <div class="kpi-label">Progress</div>
        <div class="kpi-value tabular-nums">${doc.stats.progressPercent}%</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Phases</div>
        <div class="kpi-value tabular-nums">${doc.stats.shippedPhases}/${doc.stats.phaseCount}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Tasks Done</div>
        <div class="kpi-value tabular-nums">${doc.stats.doneTasks}/${doc.stats.totalTasks}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Changelog</div>
        <div class="kpi-value tabular-nums">${doc.stats.changelogEntries}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Commits</div>
        <div class="kpi-value tabular-nums">${doc.stats.commitCount}</div>
      </div>
    </div>

    <section class="section-block" id="roadmap">
      <div class="section-header">
        <h2>Roadmap Phases</h2>
        <div class="filter-bar" role="group" aria-label="Filter roadmap tasks">
          <button type="button" class="btn active" data-filter="all">All (${doc.stats.totalTasks})</button>
          <button type="button" class="btn" data-filter="done">Done (${doc.stats.doneTasks})</button>
          <button type="button" class="btn" data-filter="open">Open (${doc.stats.openTasks})</button>
        </div>
      </div>
      ${phasesHtml}
    </section>

    ${changelogSection}

    <footer>
      <span>Schema: ${escapeHtml(doc.schema)} &middot; Generated ${generatedDate}</span>
      <span>Built with ByteSerix RoadPress (static HTML, zero external requests)</span>
    </footer>
  </main>

  <script>
    (function () {
      var root = document.documentElement;
      var toggle = document.getElementById("theme-toggle");
      function applyTheme(mode) {
        if (mode === "dark") {
          root.classList.add("dark");
          if (toggle) toggle.textContent = "Theme: Dark";
        } else {
          root.classList.remove("dark");
          if (toggle) toggle.textContent = "Theme: Light";
        }
      }
      var stored = "${theme.defaultMode}";
      try {
        stored = window.localStorage.getItem("roadpress-theme") || "light";
      } catch (_err) {}
      applyTheme(stored);
      if (toggle) {
        toggle.addEventListener("click", function () {
          var next = root.classList.contains("dark") ? "light" : "dark";
          applyTheme(next);
          try {
            window.localStorage.setItem("roadpress-theme", next);
          } catch (_err) {}
        });
      }
      var buttons = document.querySelectorAll("[data-filter]");
      var tasks = document.querySelectorAll("[data-task]");
      for (var i = 0; i < buttons.length; i += 1) {
        buttons[i].addEventListener("click", function () {
          var mode = this.getAttribute("data-filter");
          for (var j = 0; j < buttons.length; j += 1) {
            buttons[j].classList.toggle("active", buttons[j] === this);
          }
          for (var k = 0; k < tasks.length; k += 1) {
            var state = tasks[k].getAttribute("data-task");
            var visible = mode === "all" || mode === state;
            tasks[k].classList.toggle("hidden", !visible);
          }
        });
      }
    })();
  </script>
</body>
</html>
`;
}

/**
 * Generates a valid RSS 2.0 XML feed from changelog entries.
 */
export function exportChangelogRss(doc: CompiledRoadmapDocument): string {
  const siteBase = sanitizeUrl(doc.meta.siteUrl ?? doc.meta.liveUrl) ?? "https://example.com";
  const channelTitle = `${doc.meta.title} Changelog`;
  const channelDesc =
    doc.meta.description ?? `Public roadmap and changelog feed for ${doc.meta.title}.`;
  const buildDate = formatRfc822Date(doc.generatedAt);
  const feedUrl = `${siteBase.replace(/\/+$/, "")}/feed.xml`;

  const itemsXml = doc.changelog
    .map((entry) => {
      const link = `${siteBase.replace(/\/+$/, "")}/#${entry.id}`;
      const summaryLines: string[] = [];
      if (entry.summary) {
        summaryLines.push(stripMarkdownFormatting(entry.summary));
      }
      for (const section of entry.sections) {
        summaryLines.push(`${section.title}:`);
        for (const item of section.items) {
          summaryLines.push(`- ${stripMarkdownFormatting(item.text)}`);
        }
      }
      const descriptionText = summaryLines.join("\n").trim();
      const pubDate = formatRfc822Date(entry.date);

      return `    <item>
      <title>${escapeXml(`${entry.date} — ${entry.title}`)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="false">${escapeXml(entry.id)}</guid>
      <pubDate>${escapeXml(pubDate)}</pubDate>
      <description>${escapeXml(descriptionText)}</description>
    </item>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(channelTitle)}</title>
    <link>${escapeXml(siteBase)}</link>
    <description>${escapeXml(channelDesc)}</description>
    <language>en</language>
    <lastBuildDate>${escapeXml(buildDate)}</lastBuildDate>
    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />
${itemsXml}
  </channel>
</rss>
`;
}

/**
 * Generates clean GitHub Release Markdown summarizing progress, phases, latest changelog entry, and commits.
 */
export function exportReleaseMarkdown(doc: CompiledRoadmapDocument): string {
  const repoSlug = normalizeRepoSlug(doc.meta.repo);
  const lines: string[] = [];

  lines.push(`# ${doc.meta.title}${doc.meta.version ? ` (v${doc.meta.version.replace(/^v/, "")})` : ""}`);
  lines.push("");

  if (doc.meta.description) {
    lines.push(doc.meta.description);
    lines.push("");
  }

  const metaLinks: string[] = [];
  if (repoSlug) metaLinks.push(`[Repository](https://github.com/${repoSlug})`);
  const liveUrl = sanitizeUrl(doc.meta.liveUrl);
  if (liveUrl) metaLinks.push(`[Live App](${liveUrl})`);
  const siteUrl = sanitizeUrl(doc.meta.siteUrl);
  if (siteUrl && siteUrl !== liveUrl) metaLinks.push(`[Website](${siteUrl})`);
  if (metaLinks.length > 0) {
    lines.push(metaLinks.join(" · "));
    lines.push("");
  }

  lines.push("## Summary");
  lines.push("");
  lines.push("| Metric | Value |");
  lines.push("| :--- | :--- |");
  lines.push(`| Progress | ${doc.stats.progressPercent}% (${doc.stats.doneTasks}/${doc.stats.totalTasks} tasks) |`);
  lines.push(`| Phases | ${doc.stats.shippedPhases} shipped · ${doc.stats.activePhases} active · ${doc.stats.plannedPhases} planned |`);
  lines.push(`| Changelog Entries | ${doc.stats.changelogEntries} |`);
  lines.push(`| Commits | ${doc.stats.commitCount} |`);
  lines.push("");

  lines.push("## Phases");
  lines.push("");
  for (const phase of doc.phases) {
    lines.push(
      `### ${phase.index} — ${phase.title} (${STATUS_LABELS[phase.status]}, ${phase.doneCount}/${phase.totalCount} · ${phase.progressPercent}%)`,
    );
    lines.push("");
    if (phase.summary) {
      lines.push(phase.summary);
      lines.push("");
    }
    for (const item of phase.items) {
      lines.push(`- [${item.done ? "x" : " "}] ${item.text}`);
    }
    if (phase.milestone) {
      lines.push("");
      lines.push(`> **Milestone:** ${phase.milestone}`);
    }
    lines.push("");
  }

  const latest = doc.changelog[0];
  if (latest) {
    lines.push(`## Latest Changelog — ${latest.date}: ${latest.title}`);
    lines.push("");
    if (latest.summary) {
      lines.push(latest.summary);
      lines.push("");
    }
    for (const section of latest.sections) {
      lines.push(`### ${section.title} (${CATEGORY_LABELS[section.category]})`);
      lines.push("");
      for (const item of section.items) {
        lines.push(`- ${item.text}`);
      }
      lines.push("");
    }
  }

  const allCommits = collectAllCommits(doc);
  if (allCommits.length > 0) {
    lines.push("## Commits");
    lines.push("");
    for (const sha of allCommits) {
      const shortSha = sha.slice(0, 7);
      if (repoSlug) {
        lines.push(`- [\`${shortSha}\`](https://github.com/${repoSlug}/commit/${sha})`);
      } else {
        lines.push(`- \`${shortSha}\``);
      }
    }
    lines.push("");
  }

  lines.push(`---`);
  lines.push(`_Generated by RoadPress (${doc.schema}) on ${doc.generatedAt.slice(0, 10)}._`);
  lines.push("");

  return lines.join("\n");
}

/**
 * Generates a valid Atom 1.0 XML feed from changelog entries.
 */
export function exportChangelogAtom(doc: CompiledRoadmapDocument): string {
  const siteBase = (sanitizeUrl(doc.meta.siteUrl ?? doc.meta.liveUrl) ?? "https://example.com").replace(/\/+$/, "");
  const feedUrl = `${siteBase}/atom.xml`;
  const updated = doc.generatedAt;
  const feedTitle = `${doc.meta.title} Changelog`;

  const entriesXml = doc.changelog
    .map((entry) => {
      const entryUrl = `${siteBase}/#${entry.id}`;
      const entryUpdated = /^\d{4}-\d{2}-\d{2}$/.test(entry.date)
        ? `${entry.date}T00:00:00Z`
        : entry.date;
      const summaryLines: string[] = [];
      if (entry.summary) {
        summaryLines.push(stripMarkdownFormatting(entry.summary));
      }
      for (const section of entry.sections) {
        summaryLines.push(`${section.title}:`);
        for (const item of section.items) {
          summaryLines.push(`- ${stripMarkdownFormatting(item.text)}`);
        }
      }
      const summaryText = summaryLines.join("\n").trim();
      const categoriesXml = Array.from(
        new Set(entry.sections.map((s) => s.category)),
      )
        .map((cat) => `    <category term="${escapeXml(cat)}" label="${escapeXml(CATEGORY_LABELS[cat])}" />`)
        .join("\n");

      return `  <entry>
    <title>${escapeXml(`${entry.date} — ${entry.title}`)}</title>
    <id>${escapeXml(entryUrl)}</id>
    <link href="${escapeXml(entryUrl)}" rel="alternate" type="text/html" />
    <updated>${escapeXml(entryUpdated)}</updated>
${categoriesXml ? `${categoriesXml}\n` : ""}    <summary type="text">${escapeXml(summaryText)}</summary>
  </entry>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>${escapeXml(feedTitle)}</title>
  <subtitle>${escapeXml(doc.meta.description ?? `Public roadmap and changelog feed for ${doc.meta.title}.`)}</subtitle>
  <id>${escapeXml(siteBase)}/</id>
  <link href="${escapeXml(siteBase)}/" rel="alternate" type="text/html" />
  <link href="${escapeXml(feedUrl)}" rel="self" type="application/atom+xml" />
  <updated>${escapeXml(updated)}</updated>
  <author>
    <name>${escapeXml(doc.meta.title)}</name>
  </author>
${entriesXml}
</feed>
`;
}

/**
 * Produces all RoadPress export formats in a single bundle.
 */
export function exportAllBundles(
  doc: CompiledRoadmapDocument,
  options?: { theme?: Partial<ThemeConfig> },
): ExportBundle {
  return {
    json: exportRoadmapJson(doc),
    html: exportStandaloneHtml(doc, options?.theme),
    rss: exportChangelogRss(doc),
    atom: exportChangelogAtom(doc),
    markdown: exportReleaseMarkdown(doc),
  };
}
