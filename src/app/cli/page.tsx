import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, FileCode2, FileJson, FileText, Rss, Terminal } from "lucide-react";
import {
  CopyButton,
  MonoBadge,
  NoticeBanner,
  Pane,
  PaneHeader,
} from "@/components/ui/Primitives";

export const metadata: Metadata = {
  title: "CLI Reference",
  description:
    "Command-line reference for pnpm roadpress: inspect and compile Obsidian Markdown roadmaps into static HTML, JSON, RSS 2.0, and GitHub Release notes.",
};

const INSPECT_CMD = `pnpm roadpress inspect \\
  --roadmap ./docs/roadmap.md \\
  --changelog ./docs/changelog.md`;

const BUILD_CMD = `pnpm roadpress build \\
  --roadmap ./docs/roadmap.md \\
  --changelog ./docs/changelog.md \\
  --out ./dist/roadmap \\
  --title "Acme CLI" \\
  --description "Public roadmap and build-in-public changelog" \\
  --repo acme/acme-cli \\
  --live-url https://acme-cli.dev \\
  --site-url https://roadmap.acme-cli.dev`;

const WSL_CMD = `pnpm roadpress build \\
  --roadmap "/mnt/c/Users/burks/OneDrive/Belgeler/Obsidian Vault/ByteSerix/02-Projeler/ByteSerix-Hub-DevToolbox/01-Yol-Haritasi.md" \\
  --changelog "/mnt/c/Users/burks/OneDrive/Belgeler/Obsidian Vault/ByteSerix/02-Projeler/ByteSerix-Hub-DevToolbox/04-Gelisme-Gunlugu.md" \\
  --out ./public/generated \\
  --title "ByteSerix Hub & DevToolbox" \\
  --repo byteserix/byteserix-hub \\
  --live-url https://byteserix-hub.vercel.app \\
  --site-url https://byteserix-roadmap.vercel.app`;

const SCHEMA_SNIPPET = `{
  "schema": "roadpress/v1",
  "generatedAt": "2026-12-21T00:00:00Z",
  "meta": {
    "title": "ByteSerix Hub & DevToolbox",
    "description": "Local-first developer utilities",
    "repo": "byteserix/byteserix-hub",
    "liveUrl": "https://byteserix-hub.vercel.app",
    "siteUrl": "https://byteserix-roadmap.vercel.app",
    "updatedAt": "2026-12-21",
    "tags": ["roadmap", "devtools"],
    "status": "active"
  },
  "stats": {
    "phaseCount": 3,
    "shippedPhases": 1,
    "activePhases": 1,
    "plannedPhases": 1,
    "totalTasks": 18,
    "doneTasks": 10,
    "openTasks": 8,
    "progressPercent": 56,
    "changelogEntries": 1,
    "commitCount": 6
  },
  "phases": [],
  "changelog": [],
  "warnings": []
}`;

const GHA_SNIPPET = `name: Publish Roadmap
on:
  push:
    branches: [main]
    paths:
      - "docs/roadmap.md"
      - "docs/changelog.md"
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with:
          version: 9
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: |
          pnpm roadpress build \\
            --roadmap ./docs/roadmap.md \\
            --changelog ./docs/changelog.md \\
            --out ./public/generated \\
            --title "My Project" \\
            --repo \${{ github.repository }}
      - uses: actions/upload-pages-artifact@v3
        with:
          path: ./public/generated`;

const FLAGS: ReadonlyArray<{
  flag: string;
  commands: string;
  required: string;
  description: string;
}> = [
  {
    flag: "--roadmap <path>",
    commands: "inspect, build",
    required: "Yes",
    description: "Path to the source Obsidian Markdown roadmap file.",
  },
  {
    flag: "--changelog <path>",
    commands: "inspect, build",
    required: "No",
    description: "Optional Markdown development log with dated ## YYYY-MM-DD headings.",
  },
  {
    flag: "--out <dir>",
    commands: "build",
    required: "Yes",
    description: "Output directory. Created recursively if it does not exist.",
  },
  {
    flag: "--title <text>",
    commands: "build",
    required: "No",
    description: "Overrides the frontmatter project title in all exported artifacts.",
  },
  {
    flag: "--description <text>",
    commands: "build",
    required: "No",
    description: "Overrides the project description for HTML meta tags and RSS.",
  },
  {
    flag: "--repo <owner/name>",
    commands: "build",
    required: "No",
    description: "GitHub repository slug used to link commit SHAs in HTML and releases.",
  },
  {
    flag: "--live-url <url>",
    commands: "build",
    required: "No",
    description: "Canonical product URL linked from the generated HTML header.",
  },
  {
    flag: "--site-url <url>",
    commands: "build",
    required: "No",
    description: "Public base URL for RSS channel and item links.",
  },
  {
    flag: "--help, -h",
    commands: "global",
    required: "No",
    description: "Prints usage instructions and exits with status 0.",
  },
];

const OUTPUT_FILES = [
  {
    name: "roadmap.json",
    mime: "application/json",
    icon: FileJson,
    description:
      "Deterministic roadpress/v1 document containing metadata, aggregate stats, parsed phases, changelog entries, and parser warnings.",
  },
  {
    name: "index.html",
    mime: "text/html",
    icon: FileCode2,
    description:
      "Self-contained static roadmap page with Drafting Paper / Carbon Bench theme toggle, task filters, and zero external script dependencies.",
  },
  {
    name: "feed.xml",
    mime: "application/rss+xml",
    icon: Rss,
    description:
      "Valid RSS 2.0 syndication feed built from dated changelog entries with deterministic timestamps and XML-escaped descriptions.",
  },
  {
    name: "RELEASE.md",
    mime: "text/markdown",
    icon: FileText,
    description:
      "GitHub Release summary Markdown including task progress, phase status breakdown, latest changelog entry, and extracted commit SHAs.",
  },
] as const;

function CodePane({
  title,
  meta,
  code,
}: {
  title: string;
  meta: string;
  code: string;
}) {
  return (
    <Pane>
      <PaneHeader
        title={title}
        meta={meta}
        actions={<CopyButton text={code} label="Copy" copiedLabel="Copied" />}
      />
      <pre className="overflow-x-auto bg-surface p-4 font-mono text-xs leading-relaxed text-ink">
        <code>{code}</code>
      </pre>
    </Pane>
  );
}

export default function CliReferencePage() {
  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:px-6 sm:py-12">
      {/* Header */}
      <header className="space-y-4 border-b border-border pb-8">
        <div className="flex flex-wrap items-center gap-2">
          <MonoBadge tone="accent">ROADPRESS v1.0</MonoBadge>
          <MonoBadge tone="neutral">CLI REFERENCE</MonoBadge>
          <MonoBadge tone="ok">OFFLINE · DETERMINISTIC</MonoBadge>
        </div>

        <div className="space-y-2">
          <h1 className="font-display text-3xl font-bold tracking-[-0.025em] text-ink sm:text-4xl">
            CLI Reference
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-ink-secondary sm:text-base">
            Compile Obsidian Markdown roadmaps and changelogs directly from your terminal
            or CI runner using <code className="font-mono text-ink">pnpm roadpress</code>.
            Every command runs offline with deterministic output.
          </p>
        </div>

        <NoticeBanner
          tone="info"
          title="Zero-telemetry local compiler"
          action={
            <Link
              href="/studio"
              className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-ink transition-colors hover:border-border-strong hover:bg-surface-subtle"
            >
              <span>Open Web Studio</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          }
        >
          No remote API, account, or telemetry endpoint is contacted. Identical Markdown
          inputs produce byte-identical artifacts on every run.
        </NoticeBanner>
      </header>

      {/* Commands */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-accent" aria-hidden="true" />
          <h2 className="font-display text-xl font-semibold tracking-[-0.015em] text-ink">
            Commands
          </h2>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.06em] text-ink-secondary">
              01 / Inspect source notes
            </h3>
            <p className="text-xs leading-relaxed text-ink-secondary">
              Parses your roadmap and optional changelog, prints phase/task/commit counts,
              and reports any frontmatter or syntax warnings without writing files.
            </p>
            <CodePane title="inspect" meta="READ-ONLY" code={INSPECT_CMD} />
          </div>

          <div className="space-y-2">
            <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.06em] text-ink-secondary">
              02 / Build output bundle
            </h3>
            <p className="text-xs leading-relaxed text-ink-secondary">
              Compiles the source notes and writes all four static publication artifacts
              into the target directory, reporting exact byte sizes.
            </p>
            <CodePane title="build" meta="4 FILES" code={BUILD_CMD} />
          </div>
        </div>
      </section>

      {/* WSL Fedora Obsidian Vault Example */}
      <section className="space-y-3">
        <div className="space-y-1">
          <h2 className="font-display text-xl font-semibold tracking-[-0.015em] text-ink">
            WSL Fedora Vault Example
          </h2>
          <p className="max-w-3xl text-xs leading-relaxed text-ink-secondary">
            Point directly at a Windows-hosted Obsidian vault mounted under{" "}
            <code className="font-mono text-ink">/mnt/c/...</code>. Quote paths that
            contain spaces.
          </p>
        </div>
        <CodePane
          title="dogfood build"
          meta="WSL -> OBSIDIAN VAULT"
          code={WSL_CMD}
        />
      </section>

      {/* Flags Table */}
      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold tracking-[-0.015em] text-ink">
          Flags
        </h2>
        <Pane className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-surface-subtle font-mono text-[10px] uppercase tracking-[0.06em] text-ink-muted">
                  <th className="px-4 py-2.5 font-medium">Flag</th>
                  <th className="px-4 py-2.5 font-medium">Command</th>
                  <th className="px-4 py-2.5 font-medium">Required</th>
                  <th className="px-4 py-2.5 font-medium">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {FLAGS.map((row) => (
                  <tr key={row.flag} className="align-top">
                    <td className="px-4 py-2.5 font-mono text-xs font-medium whitespace-nowrap text-ink">
                      {row.flag}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] whitespace-nowrap text-ink-secondary">
                      {row.commands}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <MonoBadge tone={row.required === "Yes" ? "accent" : "neutral"}>
                        {row.required}
                      </MonoBadge>
                    </td>
                    <td className="px-4 py-2.5 text-ink-secondary">{row.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Pane>
      </section>

      {/* Output Files */}
      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold tracking-[-0.015em] text-ink">
          Output Bundle
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {OUTPUT_FILES.map((file) => {
            const Icon = file.icon;
            return (
              <Pane key={file.name} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Icon className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                    <span className="font-mono text-sm font-semibold text-ink">
                      {file.name}
                    </span>
                  </div>
                  <MonoBadge tone="neutral">{file.mime}</MonoBadge>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
                  {file.description}
                </p>
              </Pane>
            );
          })}
        </div>
      </section>

      {/* Schema & CI */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          <h2 className="font-display text-xl font-semibold tracking-[-0.015em] text-ink">
            Schema: roadpress/v1
          </h2>
          <p className="text-xs leading-relaxed text-ink-secondary">
            Typed JSON contract emitted by both the CLI and Web Studio. Safe to consume
            from static sites, dashboards, or release automation scripts.
          </p>
          <CodePane title="roadmap.json" meta="SCHEMA v1" code={SCHEMA_SNIPPET} />
        </div>

        <div className="space-y-3">
          <h2 className="font-display text-xl font-semibold tracking-[-0.015em] text-ink">
            GitHub Actions
          </h2>
          <p className="text-xs leading-relaxed text-ink-secondary">
            Rebuild and publish automatically whenever your committed roadmap or changelog
            Markdown files change on <code className="font-mono text-ink">main</code>.
          </p>
          <CodePane
            title=".github/workflows/roadmap.yml"
            meta="YAML"
            code={GHA_SNIPPET}
          />
        </div>
      </section>
    </div>
  );
}
