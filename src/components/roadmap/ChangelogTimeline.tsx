"use client";

import { useMemo, useState } from "react";
import { Calendar, GitCommitHorizontal, Search, X } from "lucide-react";
import type { ChangelogCategory, ChangelogEntry } from "@/lib/roadpress/types";
import {
  ActionButton,
  MonoBadge,
  Pane,
  type BadgeTone,
} from "@/components/ui/Primitives";

export type ChangelogFilter = "all" | ChangelogCategory;

export interface ChangelogTimelineProps {
  entries: ChangelogEntry[];
  repo?: string;
  className?: string;
}

const CATEGORY_OPTIONS: ReadonlyArray<{
  value: ChangelogFilter;
  label: string;
  tone: BadgeTone;
}> = [
  { value: "all", label: "All", tone: "neutral" },
  { value: "added", label: "Added", tone: "ok" },
  { value: "changed", label: "Changed", tone: "info" },
  { value: "fixed", label: "Fixed", tone: "warn" },
  { value: "decisions", label: "Decisions", tone: "accent" },
  { value: "notes", label: "Notes", tone: "neutral" },
];

const CATEGORY_META: Record<ChangelogCategory, { label: string; tone: BadgeTone }> = {
  added: { label: "Added", tone: "ok" },
  changed: { label: "Changed", tone: "info" },
  fixed: { label: "Fixed", tone: "warn" },
  decisions: { label: "Decisions", tone: "accent" },
  notes: { label: "Notes", tone: "neutral" },
};

function CommitPill({ sha, repo }: { sha: string; repo?: string }) {
  const short = sha.slice(0, 7);
  if (repo) {
    return (
      <a
        href={`https://github.com/${repo}/commit/${sha}`}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 rounded border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink-secondary transition-colors hover:border-accent hover:text-accent tabular-nums"
      >
        <GitCommitHorizontal className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>{short}</span>
      </a>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink-secondary tabular-nums">
      <GitCommitHorizontal className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{short}</span>
    </span>
  );
}

export function ChangelogTimeline({
  entries,
  repo,
  className,
}: ChangelogTimelineProps) {
  const [category, setCategory] = useState<ChangelogFilter>("all");
  const [search, setSearch] = useState("");

  const query = search.trim().toLowerCase();

  const categoryCounts = useMemo(() => {
    const counts: Record<ChangelogFilter, number> = {
      all: 0,
      added: 0,
      changed: 0,
      fixed: 0,
      decisions: 0,
      notes: 0,
    };
    for (const entry of entries) {
      for (const section of entry.sections) {
        counts[section.category] += section.items.length;
        counts.all += section.items.length;
      }
    }
    return counts;
  }, [entries]);

  const filteredEntries = useMemo(() => {
    return entries
      .map((entry) => {
        const entryHeaderMatches =
          query.length > 0 &&
          (entry.title.toLowerCase().includes(query) ||
            entry.date.toLowerCase().includes(query) ||
            entry.summary?.toLowerCase().includes(query) ||
            entry.commits.some((sha) => sha.toLowerCase().includes(query)));

        const sections = entry.sections
          .filter((sec) => category === "all" || sec.category === category)
          .map((sec) => {
            const items = sec.items.filter((item) => {
              if (!query || entryHeaderMatches) return true;
              return (
                item.text.toLowerCase().includes(query) ||
                sec.title.toLowerCase().includes(query) ||
                item.commits.some((sha) => sha.toLowerCase().includes(query))
              );
            });
            return { ...sec, items };
          })
          .filter((sec) => sec.items.length > 0);

        return { entry, sections, entryHeaderMatches };
      })
      .filter(({ sections, entryHeaderMatches }) => {
        if (sections.length > 0) return true;
        return category === "all" && entryHeaderMatches;
      });
  }, [entries, category, query]);

  const hasActiveFilters = category !== "all" || query.length > 0;

  return (
    <div className={className ? `space-y-4 ${className}` : "space-y-4"}>
      {/* Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="group"
          aria-label="Filter changelog by category"
          className="flex flex-wrap items-center gap-1.5"
        >
          {CATEGORY_OPTIONS.map((opt) => {
            const active = category === opt.value;
            const count = categoryCounts[opt.value];
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setCategory(opt.value)}
                aria-pressed={active}
                className={[
                  "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                  active
                    ? "border-accent bg-accent-soft text-accent"
                    : "border-border bg-surface text-ink-secondary hover:border-border-strong hover:text-ink",
                ].join(" ")}
              >
                <span>{opt.label}</span>
                <span
                  className={[
                    "font-mono text-[10px] tabular-nums",
                    active ? "text-accent" : "text-ink-muted",
                  ].join(" ")}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search dates, notes, or SHAs..."
            aria-label="Search changelog entries"
            className="h-8 w-full rounded-md border border-border bg-surface pr-8 pl-8 font-sans text-xs text-ink placeholder:text-ink-muted focus:border-border-strong focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent"
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-ink-muted hover:text-ink"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Empty state */}
      {filteredEntries.length === 0 ? (
        <Pane className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
          <p className="font-mono text-xs uppercase tracking-[0.06em] text-ink-muted">
            No matching changelog entries
          </p>
          <p className="max-w-sm text-xs text-ink-secondary">
            Try another category or clear the search filter to inspect the full log.
          </p>
          {hasActiveFilters ? (
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() => {
                setCategory("all");
                setSearch("");
              }}
            >
              Reset filters
            </ActionButton>
          ) : null}
        </Pane>
      ) : (
        <ol className="relative space-y-5 pl-6">
          <div
            aria-hidden="true"
            className="absolute top-2 bottom-2 left-[7px] w-px bg-border"
          />
          {filteredEntries.map(({ entry, sections }, idx) => (
            <li key={entry.id} className="relative">
              <span
                aria-hidden="true"
                className={[
                  "absolute top-4 -left-[22px] h-2.5 w-2.5 rounded-[2px] border",
                  idx === 0
                    ? "border-accent bg-accent"
                    : "border-border-strong bg-surface",
                ].join(" ")}
              />

              <Pane className="overflow-hidden">
                <div className="border-b border-border bg-surface-subtle px-4 py-3 sm:px-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="inline-flex items-center gap-1.5 rounded border border-border-strong bg-surface px-2 py-0.5 font-mono text-[11px] font-semibold text-ink tabular-nums">
                        <Calendar className="h-3 w-3 text-ink-muted" aria-hidden="true" />
                        {entry.date}
                      </span>
                      {entry.version ? (
                        <MonoBadge tone="accent" className="tabular-nums">
                          v{entry.version.replace(/^v/, "")}
                        </MonoBadge>
                      ) : null}
                      {entry.visibility === "private" || entry.visibility === "internal" ? (
                        <MonoBadge tone="warn">{entry.visibility}</MonoBadge>
                      ) : null}
                      <h3 className="font-display text-base font-semibold tracking-[-0.01em] text-ink">
                        {entry.title}
                      </h3>
                    </div>

                    {entry.commits.length > 0 ? (
                      <span className="font-mono text-[10px] uppercase tracking-[0.05em] text-ink-muted tabular-nums">
                        {entry.commits.length} commit
                        {entry.commits.length === 1 ? "" : "s"}
                      </span>
                    ) : null}
                  </div>

                  {entry.summary ? (
                    <p className="mt-2 max-w-3xl text-xs leading-relaxed text-ink-secondary">
                      {entry.summary}
                    </p>
                  ) : null}
                </div>

                {sections.length > 0 ? (
                  <div className="divide-y divide-border">
                    {sections.map((section, sIdx) => {
                      const meta = CATEGORY_META[section.category];
                      return (
                        <div key={`${entry.id}-${sIdx}`} className="px-4 py-3.5 sm:px-5">
                          <div className="mb-2.5 flex flex-wrap items-center gap-2">
                            <MonoBadge tone={meta.tone}>{meta.label}</MonoBadge>
                            {section.title.toLowerCase() !== meta.label.toLowerCase() ? (
                              <span className="font-mono text-[11px] font-medium text-ink-secondary">
                                {section.title}
                              </span>
                            ) : null}
                          </div>

                          <ul className="space-y-2">
                            {section.items.map((item) => (
                              <li
                                key={item.id}
                                className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4"
                              >
                                <div className="flex min-w-0 items-start gap-2.5">
                                  <span
                                    aria-hidden="true"
                                    className="mt-2 h-1 w-1 shrink-0 bg-border-strong"
                                  />
                                  <span className="text-sm leading-snug text-ink">
                                    {item.text}
                                  </span>
                                </div>

                                {item.commits.length > 0 ? (
                                  <div className="flex shrink-0 flex-wrap items-center gap-1 pl-3.5 sm:justify-end sm:pl-0">
                                    {item.commits.map((sha) => (
                                      <CommitPill key={sha} sha={sha} repo={repo} />
                                    ))}
                                  </div>
                                ) : null}
                              </li>
                            ))}
                          </ul>
                        </div>
                      );
                    })}
                  </div>
                ) : null}

                {entry.commits.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1.5 border-t border-border bg-surface-subtle px-4 py-2.5 sm:px-5">
                    <span className="mr-1 font-mono text-[10px] font-medium uppercase tracking-[0.05em] text-ink-muted">
                      Commits
                    </span>
                    {entry.commits.map((sha) => (
                      <CommitPill key={sha} sha={sha} repo={repo} />
                    ))}
                  </div>
                ) : null}
              </Pane>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
