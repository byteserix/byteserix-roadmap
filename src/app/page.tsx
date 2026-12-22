import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Download,
  FileCode2,
  FileJson,
  FileText,
  Rss,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import byteserixLive from "@/data/byteserix-live.json";
import type { CompiledRoadmapDocument } from "@/lib/roadpress/types";
import { ChangelogTimeline } from "@/components/roadmap/ChangelogTimeline";
import { RoadmapBoard } from "@/components/roadmap/RoadmapBoard";
import { MonoBadge, StatPill } from "@/components/ui/Primitives";

const doc = byteserixLive as CompiledRoadmapDocument;

const ARTIFACTS = [
  {
    href: "/generated/index.html",
    filename: "index.html",
    format: "Standalone HTML",
    detail: "Single-file static roadmap page with inline CSS",
    icon: FileCode2,
    download: true,
  },
  {
    href: "/generated/roadmap.json",
    filename: "roadmap.json",
    format: "roadpress/v1 JSON",
    detail: "Typed schema for apps, CI checks, and embeds",
    icon: FileJson,
    download: false,
  },
  {
    href: "/generated/feed.xml",
    filename: "feed.xml",
    format: "RSS 2.0 XML",
    detail: "Syndication feed generated from changelog entries",
    icon: Rss,
    download: false,
  },
  {
    href: "/generated/atom.xml",
    filename: "atom.xml",
    format: "Atom 1.0 XML",
    detail: "Atom feed with categories & ISO-8601 dates",
    icon: Rss,
    download: false,
  },
  {
    href: "/generated/RELEASE.md",
    filename: "RELEASE.md",
    format: "Release Markdown",
    detail: "Categorized notes ready for GitHub Releases",
    icon: FileText,
    download: false,
  },
] as const;

const API_ENDPOINTS = [
  { href: "/api/roadmap", label: "GET /api/roadmap", note: "JSON · filter status/category" },
  { href: "/api/changelog", label: "GET /api/changelog", note: "JSON · filter version/category" },
  { href: "/api/feed/rss", label: "GET /api/feed/rss", note: "RSS 2.0 XML" },
  { href: "/api/feed/atom", label: "GET /api/feed/atom", note: "Atom 1.0 XML" },
] as const;

export default function HomePage() {
  return (
    <div className="bg-bg">
      {/* Architectural Hero */}
      <section className="relative overflow-hidden border-b border-border bg-surface">
        <div
          aria-hidden="true"
          className="bg-bench-grid pointer-events-none absolute inset-0 opacity-65 [mask-image:radial-gradient(ellipse_75%_80%_at_50%_0%,black_25%,transparent_82%)]"
        />

        <div className="relative mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="max-w-3xl space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <MonoBadge tone="accent">{doc.schema}</MonoBadge>
              <MonoBadge tone="ok">
                <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>LOCAL · 0 KB SENT</span>
              </MonoBadge>
              {doc.meta.updatedAt ? (
                <span className="font-mono text-[11px] uppercase tracking-[0.05em] text-ink-muted tabular-nums">
                  Compiled {doc.meta.updatedAt}
                </span>
              ) : null}
            </div>

            <div className="space-y-4">
              <h1 className="font-display text-3xl font-bold tracking-[-0.03em] text-ink sm:text-5xl sm:leading-[1.06]">
                Write once in Obsidian.
                <br />
                Publish everywhere.
              </h1>
              <p className="max-w-2xl text-base leading-relaxed text-ink-secondary sm:text-[17px]">
                A local-first CLI and browser studio that compiles Obsidian Markdown
                roadmaps and changelogs into standalone HTML,{" "}
                <code className="rounded border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-[13px] text-ink">
                  roadpress/v1
                </code>{" "}
                JSON, RSS 2.0 XML, and Release Markdown.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Link
                href="/studio"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-accent bg-accent px-4 text-sm font-medium whitespace-nowrap text-white transition-colors hover:border-accent-hover hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <span>Open Studio</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
              <Link
                href="/cli"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-border bg-surface px-4 text-sm font-medium whitespace-nowrap text-ink transition-colors hover:border-border-strong hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <Terminal className="h-4 w-4 shrink-0 text-ink-secondary" aria-hidden="true" />
                <span>CLI Reference</span>
              </Link>
              <a
                href="/generated/index.html"
                download="index.html"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-border bg-surface-subtle px-4 text-sm font-medium whitespace-nowrap text-ink-secondary transition-colors hover:border-border-strong hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Download Live HTML</span>
              </a>
            </div>
          </div>

          {/* Live Compiled Artifact Strip */}
          <div className="mt-12 border-t border-border pt-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-ink-muted">
                Live Compiled Artifacts
              </span>
              <span className="font-mono text-[11px] text-ink-muted">
                Source: {doc.meta.title}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 lg:grid-cols-5">
              {ARTIFACTS.map((artifact) => {
                const Icon = artifact.icon;
                return (
                  <a
                    key={artifact.href}
                    href={artifact.href}
                    download={artifact.download ? artifact.filename : undefined}
                    className="group flex flex-col justify-between gap-3 bg-surface p-4 transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-border bg-surface-subtle text-ink-secondary transition-colors group-hover:border-border-strong group-hover:text-accent">
                          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                        <span className="font-mono text-xs font-semibold text-ink">
                          {artifact.filename}
                        </span>
                      </div>
                      <ArrowUpRight
                        className="h-3.5 w-3.5 shrink-0 text-ink-muted transition-colors group-hover:text-accent"
                        aria-hidden="true"
                      />
                    </div>
                    <div className="space-y-0.5">
                      <div className="font-mono text-[10px] font-medium uppercase tracking-[0.05em] text-accent">
                        {artifact.format}
                      </div>
                      <p className="text-xs leading-snug text-ink-secondary">
                        {artifact.detail}
                      </p>
                    </div>
                  </a>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
                Live API &amp; Feeds:
              </span>
              {API_ENDPOINTS.map((ep) => (
                <a
                  key={ep.href}
                  href={ep.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={ep.note}
                  className="inline-flex items-center gap-1 rounded border border-border bg-surface px-2 py-1 font-mono text-[11px] text-ink-secondary transition-colors hover:border-accent hover:text-accent"
                >
                  <span>{ep.label}</span>
                  <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Stats Strip */}
      <section className="border-b border-border bg-surface-subtle">
        <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <div className="rounded-md border border-border bg-surface px-3.5 py-3">
              <div className="font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-ink-muted">
                Phases
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-mono text-xl font-semibold text-ink tabular-nums">
                  {doc.stats.phaseCount}
                </span>
                <span className="font-mono text-[11px] text-ink-secondary tabular-nums">
                  {doc.stats.shippedPhases} shipped
                </span>
              </div>
            </div>

            <div className="rounded-md border border-border bg-surface px-3.5 py-3">
              <div className="font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-ink-muted">
                Tasks
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-mono text-xl font-semibold text-ink tabular-nums">
                  {doc.stats.doneTasks}/{doc.stats.totalTasks}
                </span>
                <span className="font-mono text-[11px] font-semibold text-accent tabular-nums">
                  {doc.stats.progressPercent}%
                </span>
              </div>
            </div>

            <div className="rounded-md border border-border bg-surface px-3.5 py-3">
              <div className="font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-ink-muted">
                Changelog Entries
              </div>
              <div className="mt-1 font-mono text-xl font-semibold text-ink tabular-nums">
                {doc.stats.changelogEntries}
              </div>
            </div>

            <div className="rounded-md border border-border bg-surface px-3.5 py-3">
              <div className="font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-ink-muted">
                Commits
              </div>
              <div className="mt-1 font-mono text-xl font-semibold text-ink tabular-nums">
                {doc.stats.commitCount}
              </div>
            </div>

            <div className="col-span-2 flex flex-col justify-center rounded-md border border-border bg-surface px-3.5 py-3 sm:col-span-2 lg:col-span-1">
              <div className="font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-ink-muted">
                Execution Model
              </div>
              <div className="mt-1.5">
                <StatPill label="LOCAL" value="0 KB SENT" tone="ok" className="w-full justify-between" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Embedded Live Roadmap */}
      <section className="mx-auto max-w-6xl space-y-6 px-4 py-12 sm:px-6 sm:py-14">
        <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1.5">
            <div className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-accent">
              01 / Live Roadmap
            </div>
            <h2 className="font-display text-2xl font-semibold tracking-[-0.02em] text-ink">
              {doc.meta.title}
            </h2>
            <p className="text-xs text-ink-secondary">
              Compiled live from{" "}
              <code className="rounded border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-[11px] text-ink">
                ByteSerix/02-Projeler/ByteSerix-Hub-DevToolbox/01-Yol-Haritasi.md
              </code>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {doc.meta.repo ? (
              <a
                href={`https://github.com/${doc.meta.repo}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-3 font-mono text-[11px] text-ink-secondary transition-colors hover:border-border-strong hover:text-ink"
              >
                <span>{doc.meta.repo}</span>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </a>
            ) : null}
            {doc.meta.liveUrl ? (
              <a
                href={doc.meta.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-3 font-mono text-[11px] text-ink-secondary transition-colors hover:border-border-strong hover:text-ink"
              >
                <span>Live App</span>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </a>
            ) : null}
          </div>
        </div>

        <RoadmapBoard phases={doc.phases} stats={doc.stats} repo={doc.meta.repo} />
      </section>

      {/* Embedded Live Changelog */}
      <section className="border-t border-border bg-surface-subtle/50">
        <div className="mx-auto max-w-6xl space-y-6 px-4 py-12 sm:px-6 sm:py-14">
          <div className="flex flex-col gap-2 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1.5">
              <div className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-accent">
                02 / Changelog Timeline
              </div>
              <h2 className="font-display text-2xl font-semibold tracking-[-0.02em] text-ink">
                Build-in-Public Log
              </h2>
              <p className="text-xs text-ink-secondary">
                Extracted from{" "}
                <code className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[11px] text-ink">
                  ByteSerix/02-Projeler/ByteSerix-Hub-DevToolbox/04-Gelisme-Gunlugu.md
                </code>
              </p>
            </div>

            <a
              href="/generated/feed.xml"
              className="inline-flex h-8 w-fit items-center gap-1.5 rounded-md border border-border bg-surface px-3 font-mono text-[11px] text-ink-secondary transition-colors hover:border-border-strong hover:text-ink"
            >
              <Rss className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
              <span>feed.xml</span>
            </a>
          </div>

          <ChangelogTimeline entries={doc.changelog} repo={doc.meta.repo} />
        </div>
      </section>
    </div>
  );
}
