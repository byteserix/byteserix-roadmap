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
  title: "CLI & API Reference",
  description:
    "RoadPress v2.0 CLI commands (inspect, build, validate, changelog, release, import-github), JSON API endpoints, and RSS/Atom feeds.",
};

const COMMANDS_SNIPPET = `# Validate Markdown before publishing (strict fails on warnings)
pnpm roadpress validate --roadmap ./roadmap.md --changelog ./changelog.md --strict

# Build all 5 artifacts (roadmap.json, index.html, feed.xml, atom.xml, RELEASE.md)
pnpm roadpress build --roadmap ./roadmap.md --changelog ./changelog.md \\
  --out ./public/generated --audience public --theme slate --accent "#2563EB"

# Generate changelog from conventional commits with SemVer bump
pnpm roadpress changelog --from-git --since v1.0.0 --bump minor --out ./CHANGELOG.md

# Prepare (dry-run) or publish a GitHub Release
pnpm roadpress release --roadmap ./roadmap.md --repo owner/repo --bump minor
GITHUB_TOKEN=ghp_... pnpm roadpress release --roadmap ./roadmap.md --repo owner/repo --tag v1.1.0 --publish

# Import GitHub Issues, Releases, or Projects v2 into Obsidian Markdown
pnpm roadpress import-github --repo byteserix/byteserix-roadmap --issues --out ./roadmap.md
pnpm roadpress import-github --repo byteserix/byteserix-roadmap --releases --out ./releases.md`;

const API_ROUTES = [
  { method: "GET", path: "/api/roadmap", params: "?status=active&category=feature&phase=01", desc: "Public roadpress/v1 JSON roadmap with optional filters and CORS." },
  { method: "GET", path: "/api/changelog", params: "?category=added&version=1.0.0&limit=5", desc: "Filtered changelog JSON with latestVersion metadata." },
  { method: "GET", path: "/api/feed/rss", params: "—", desc: "Live RSS 2.0 XML syndication feed (application/rss+xml)." },
  { method: "GET", path: "/api/feed/atom", params: "—", desc: "Live Atom 1.0 XML feed with categories & ISO-8601 dates." },
] as const;

const FLAGS = [
  { flag: "--audience <public|all>", commands: "inspect, build", desc: "Hides [private]/[internal] phases, tasks, and changelog entries in public mode (default)." },
  { flag: "--theme <preset>", commands: "build", desc: "Standalone HTML theme: workbench | slate | forest | amber." },
  { flag: "--accent <#hex>", commands: "build", desc: "Custom accent hex color override for standalone HTML output." },
  { flag: "--mode <light|dark>", commands: "build", desc: "Default initial color scheme for standalone HTML." },
  { flag: "--version <semver>", commands: "build, changelog", desc: "Explicit SemVer version override (e.g. 2.0.0)." },
  { flag: "--bump <major|minor|patch>", commands: "changelog, release", desc: "Computes next SemVer tag from current version or git tag." },
  { flag: "--strict / --json", commands: "validate, release", desc: "Treat warnings as errors or emit machine-readable JSON." },
] as const;

const OUTPUT_FILES = [
  { name: "roadmap.json", mime: "application/json", icon: FileJson, desc: "Deterministic roadpress/v1 JSON with categories, SemVer, and hiddenPrivateCount." },
  { name: "index.html", mime: "text/html", icon: FileCode2, desc: "Zero-external-script HTML5 roadmap with customizable theme preset and accent color." },
  { name: "feed.xml", mime: "application/rss+xml", icon: Rss, desc: "Valid RSS 2.0 XML feed with deterministic RFC-822 dates." },
  { name: "atom.xml", mime: "application/atom+xml", icon: Rss, desc: "Valid Atom 1.0 XML feed with category terms and ISO-8601 timestamps." },
  { name: "RELEASE.md", mime: "text/markdown", icon: FileText, desc: "GitHub Release notes with summary table, version header, and commit SHAs." },
] as const;

export default function CliReferencePage() {
  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:px-6 sm:py-12">
      <header className="space-y-4 border-b border-border pb-8">
        <div className="flex flex-wrap items-center gap-2">
          <MonoBadge tone="accent">ROADPRESS v2.0</MonoBadge>
          <MonoBadge tone="neutral">CLI &amp; JSON API</MonoBadge>
          <MonoBadge tone="ok">SIMPLE · RELIABLE</MonoBadge>
        </div>

        <div className="space-y-2">
          <h1 className="font-display text-3xl font-bold tracking-[-0.025em] text-ink sm:text-4xl">
            CLI &amp; API Reference
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-ink-secondary sm:text-base">
            Reliable, minimal tooling for publishing Obsidian roadmaps and changelogs
            as static HTML, JSON APIs, RSS/Atom feeds, and GitHub Releases.
          </p>
        </div>

        <NoticeBanner
          tone="info"
          title="Public-by-default safety"
          action={
            <Link
              href="/studio"
              className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-ink transition-colors hover:border-border-strong hover:bg-surface-subtle"
            >
              <span>Open Studio</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          }
        >
          Items tagged <code className="font-mono">[private]</code> or{" "}
          <code className="font-mono">[internal]</code> are automatically stripped from
          public builds, JSON API routes, and RSS/Atom feeds.
        </NoticeBanner>
      </header>

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-accent" aria-hidden="true" />
          <h2 className="font-display text-xl font-semibold text-ink">CLI Commands</h2>
        </div>
        <Pane className="min-w-0 overflow-hidden">
          <PaneHeader
            title="pnpm roadpress"
            meta="6 COMMANDS"
            actions={<CopyButton text={COMMANDS_SNIPPET} label="Copy" copiedLabel="Copied" />}
          />
          <pre className="overflow-x-auto bg-surface p-4 font-mono text-xs leading-relaxed text-ink">
            <code>{COMMANDS_SNIPPET}</code>
          </pre>
        </Pane>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-ink">Live JSON API &amp; Feeds</h2>
        <Pane className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-surface-subtle font-mono text-[10px] uppercase tracking-[0.06em] text-ink-muted">
                  <th className="px-4 py-2.5 font-medium">Method</th>
                  <th className="px-4 py-2.5 font-medium">Endpoint</th>
                  <th className="px-4 py-2.5 font-medium">Query Params</th>
                  <th className="px-4 py-2.5 font-medium">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {API_ROUTES.map((route) => (
                  <tr key={route.path}>
                    <td className="px-4 py-2.5">
                      <MonoBadge tone="ok">{route.method}</MonoBadge>
                    </td>
                    <td className="px-4 py-2.5 font-mono font-semibold text-ink">
                      <a href={route.path} target="_blank" rel="noopener noreferrer" className="hover:text-accent hover:underline">
                        {route.path}
                      </a>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-ink-secondary">{route.params}</td>
                    <td className="px-4 py-2.5 text-ink-secondary">{route.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Pane>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-ink">v2.0 Flags</h2>
        <Pane className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-surface-subtle font-mono text-[10px] uppercase tracking-[0.06em] text-ink-muted">
                  <th className="px-4 py-2.5 font-medium">Flag</th>
                  <th className="px-4 py-2.5 font-medium">Commands</th>
                  <th className="px-4 py-2.5 font-medium">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {FLAGS.map((row) => (
                  <tr key={row.flag}>
                    <td className="px-4 py-2.5 font-mono font-medium whitespace-nowrap text-ink">{row.flag}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px] whitespace-nowrap text-ink-secondary">{row.commands}</td>
                    <td className="px-4 py-2.5 text-ink-secondary">{row.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Pane>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-ink">Output Bundle (5 Artifacts)</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {OUTPUT_FILES.map((file) => {
            const Icon = file.icon;
            return (
              <Pane key={file.name} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Icon className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                    <span className="font-mono text-sm font-semibold text-ink">{file.name}</span>
                  </div>
                  <MonoBadge tone="neutral">{file.mime}</MonoBadge>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-ink-secondary">{file.desc}</p>
              </Pane>
            );
          })}
        </div>
      </section>
    </div>
  );
}
