"use client";

import { useMemo, useState } from "react";
import { Check, Flag, GitCommitHorizontal, Search, X } from "lucide-react";
import type {
  PhaseStatus,
  RoadmapItem,
  RoadmapPhase,
  RoadmapStats,
} from "@/lib/roadpress/types";
import {
  ActionButton,
  MonoBadge,
  Pane,
  SegmentedControl,
  StatPill,
  type BadgeTone,
} from "@/components/ui/Primitives";

export type RoadmapFilter = "all" | "done" | "open";

export interface RoadmapBoardProps {
  phases: RoadmapPhase[];
  stats: RoadmapStats;
  repo?: string;
  className?: string;
}

const PHASE_STATUS_META: Record<PhaseStatus, { label: string; tone: BadgeTone }> = {
  shipped: { label: "Shipped", tone: "ok" },
  active: { label: "Active", tone: "accent" },
  planned: { label: "Planned", tone: "neutral" },
};

function matchesQuery(item: RoadmapItem, phase: RoadmapPhase, query: string): boolean {
  if (!query) return true;
  if (item.text.toLowerCase().includes(query)) return true;
  if (phase.title.toLowerCase().includes(query)) return true;
  if (phase.index.toLowerCase().includes(query)) return true;
  if (phase.summary?.toLowerCase().includes(query)) return true;
  return item.commits.some((sha) => sha.toLowerCase().includes(query));
}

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

export function RoadmapBoard({
  phases,
  stats,
  repo,
  className,
}: RoadmapBoardProps) {
  const [filter, setFilter] = useState<RoadmapFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [search, setSearch] = useState("");

  const query = search.trim().toLowerCase();

  const availableCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const phase of phases) {
      if (phase.category) counts.set(phase.category, (counts.get(phase.category) ?? 0) + 1);
      for (const item of phase.items) {
        if (item.category) counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [phases]);

  const filteredPhases = useMemo(() => {
    return phases
      .map((phase) => {
        const items = phase.items.filter((item) => {
          if (filter === "done" && !item.done) return false;
          if (filter === "open" && item.done) return false;
          if (categoryFilter !== "all" && item.category !== categoryFilter && phase.category !== categoryFilter) {
            return false;
          }
          return matchesQuery(item, phase, query);
        });
        return { phase, items };
      })
      .filter(({ items, phase }) => {
        if (items.length > 0) return true;
        if (!query && filter === "all" && categoryFilter === "all") return true;
        if (categoryFilter !== "all" && phase.category === categoryFilter && filter === "all") return true;
        if (
          query &&
          filter === "all" &&
          (phase.title.toLowerCase().includes(query) ||
            phase.summary?.toLowerCase().includes(query) ||
            phase.milestone?.toLowerCase().includes(query))
        ) {
          return true;
        }
        return false;
      });
  }, [phases, filter, categoryFilter, query]);

  const visibleTaskCount = useMemo(
    () => filteredPhases.reduce((acc, entry) => acc + entry.items.length, 0),
    [filteredPhases],
  );

  const clampedPercent = Math.max(0, Math.min(100, stats.progressPercent));
  const hasActiveFilters = filter !== "all" || categoryFilter !== "all" || query.length > 0;

  return (
    <div className={className ? `space-y-4 ${className}` : "space-y-4"}>
      {/* Overall progress summary strip */}
      <Pane className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-2.5">
                <span className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-ink-muted">
                  Overall Progress
                </span>
                <span className="font-mono text-sm font-semibold text-ink tabular-nums">
                  {stats.doneTasks} / {stats.totalTasks} tasks
                </span>
              </div>
              <span className="font-mono text-lg font-semibold text-accent tabular-nums">
                {clampedPercent}%
              </span>
            </div>
            <div
              className="h-2 w-full overflow-hidden rounded-sm border border-border bg-surface-subtle"
              role="progressbar"
              aria-valuenow={clampedPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Overall roadmap completion"
            >
              <div
                className="h-full bg-accent transition-[width] duration-300"
                style={{ width: `${clampedPercent}%` }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:pl-4">
            <StatPill label="Shipped" value={stats.shippedPhases} tone="ok" />
            <StatPill label="Active" value={stats.activePhases} tone="accent" />
            <StatPill label="Planned" value={stats.plannedPhases} tone="neutral" />
            {stats.commitCount > 0 ? (
              <StatPill label="Commits" value={stats.commitCount} tone="neutral" />
            ) : null}
          </div>
        </div>
      </Pane>

      {/* Toolbar */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <SegmentedControl<RoadmapFilter>
          ariaLabel="Filter roadmap tasks"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All", count: stats.totalTasks },
            { value: "done", label: "Done", count: stats.doneTasks },
            { value: "open", label: "Open", count: stats.openTasks },
          ]}
        />

        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter phases, tasks, or SHAs..."
            aria-label="Filter roadmap tasks"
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

      {availableCategories.length > 0 ? (
        <div
          role="group"
          aria-label="Filter roadmap by category"
          className="flex flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            onClick={() => setCategoryFilter("all")}
            aria-pressed={categoryFilter === "all"}
            className={[
              "inline-flex h-6 cursor-pointer items-center rounded border px-2 font-mono text-[10px] font-medium uppercase tracking-[0.04em] transition-colors",
              categoryFilter === "all"
                ? "border-accent bg-accent-soft text-accent"
                : "border-border bg-surface text-ink-muted hover:border-border-strong hover:text-ink",
            ].join(" ")}
          >
            All Categories
          </button>
          {availableCategories.map(([cat, count]) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              aria-pressed={categoryFilter === cat}
              className={[
                "inline-flex h-6 cursor-pointer items-center gap-1 rounded border px-2 font-mono text-[10px] font-medium uppercase tracking-[0.04em] transition-colors",
                categoryFilter === cat
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-border bg-surface text-ink-secondary hover:border-border-strong hover:text-ink",
              ].join(" ")}
            >
              <span>{cat}</span>
              <span className="tabular-nums opacity-70">{count}</span>
            </button>
          ))}
        </div>
      ) : null}

      {hasActiveFilters ? (
        <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-ink-muted tabular-nums">
          <span>
            Showing {visibleTaskCount} task{visibleTaskCount === 1 ? "" : "s"} across{" "}
            {filteredPhases.length} phase{filteredPhases.length === 1 ? "" : "s"}
          </span>
          <button
            type="button"
            onClick={() => {
              setFilter("all");
              setCategoryFilter("all");
              setSearch("");
            }}
            className="cursor-pointer font-mono text-[11px] font-medium text-accent hover:underline"
          >
            Reset filters
          </button>
        </div>
      ) : null}

      {/* Phase cards */}
      {filteredPhases.length === 0 ? (
        <Pane className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
          <p className="font-mono text-xs uppercase tracking-[0.06em] text-ink-muted">
            No matching tasks
          </p>
          <p className="max-w-sm text-xs text-ink-secondary">
            Adjust the status filter or search query to inspect other phases.
          </p>
          {hasActiveFilters ? (
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() => {
                setFilter("all");
                setSearch("");
              }}
            >
              Reset filters
            </ActionButton>
          ) : null}
        </Pane>
      ) : (
        <div className="space-y-4">
          {filteredPhases.map(({ phase, items }) => {
            const statusMeta = PHASE_STATUS_META[phase.status];
            const phasePct = Math.max(0, Math.min(100, phase.progressPercent));
            return (
              <Pane key={phase.id} className="overflow-hidden">
                <div className="border-b border-border bg-surface-subtle px-4 py-3.5 sm:px-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                      <span className="inline-flex h-6 min-w-6 items-center justify-center rounded border border-border-strong bg-surface px-1.5 font-mono text-[11px] font-semibold text-ink tabular-nums">
                        {phase.index}
                      </span>
                      <h3 className="font-display text-base font-semibold tracking-[-0.01em] text-ink">
                        {phase.title}
                      </h3>
                      <MonoBadge tone={statusMeta.tone}>{statusMeta.label}</MonoBadge>
                      {phase.category ? (
                        <MonoBadge tone="info">{phase.category}</MonoBadge>
                      ) : null}
                      {phase.visibility === "private" || phase.visibility === "internal" ? (
                        <MonoBadge tone="warn">{phase.visibility}</MonoBadge>
                      ) : null}
                    </div>

                    <div className="flex shrink-0 items-center gap-3">
                      <span className="font-mono text-xs font-medium text-ink-secondary tabular-nums">
                        {phase.doneCount} / {phase.totalCount}
                      </span>
                      <div className="h-1.5 w-24 overflow-hidden rounded-sm border border-border bg-surface">
                        <div
                          className={
                            phase.status === "shipped"
                              ? "h-full bg-ok"
                              : "h-full bg-accent"
                          }
                          style={{ width: `${phasePct}%` }}
                        />
                      </div>
                      <span className="w-9 text-right font-mono text-xs font-semibold text-ink tabular-nums">
                        {phasePct}%
                      </span>
                    </div>
                  </div>

                  {phase.summary ? (
                    <p className="mt-2 max-w-3xl text-xs leading-relaxed text-ink-secondary">
                      {phase.summary}
                    </p>
                  ) : null}
                </div>

                {items.length > 0 ? (
                  <ul className="divide-y divide-border">
                    {items.map((item) => (
                      <li
                        key={item.id}
                        className="flex flex-col gap-2 px-4 py-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4 sm:px-5"
                      >
                        <div className="flex min-w-0 items-start gap-3">
                          <span
                            aria-hidden="true"
                            className={[
                              "mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border",
                              item.done
                                ? "border-ok bg-ok/10 text-ok"
                                : "border-border-strong bg-surface",
                            ].join(" ")}
                          >
                            {item.done ? <Check className="h-3 w-3 stroke-[2.5]" /> : null}
                          </span>
                          <span
                            className={[
                              "text-sm leading-snug",
                              item.done ? "text-ink-secondary" : "text-ink",
                            ].join(" ")}
                          >
                            {item.text}
                          </span>
                        </div>

                        {item.commits.length > 0 || item.category || item.issueNumber || item.visibility === "private" || item.visibility === "internal" ? (
                          <div className="flex shrink-0 flex-wrap items-center gap-1 pl-7 sm:justify-end sm:pl-0">
                            {item.category ? <MonoBadge tone="info">{item.category}</MonoBadge> : null}
                            {item.visibility === "private" || item.visibility === "internal" ? (
                              <MonoBadge tone="warn">{item.visibility}</MonoBadge>
                            ) : null}
                            {item.issueNumber ? (
                              <span className="inline-flex items-center rounded border border-border bg-surface-subtle px-1.5 py-0.5 font-mono text-[10px] text-ink-muted tabular-nums">
                                #{item.issueNumber}
                              </span>
                            ) : null}
                            {item.commits.map((sha) => (
                              <CommitPill key={sha} sha={sha} repo={repo} />
                            ))}
                          </div>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="px-4 py-4 font-mono text-xs text-ink-muted sm:px-5">
                    No tasks in this phase.
                  </div>
                )}

                {phase.milestone ? (
                  <div className="flex items-start gap-2 border-t border-border bg-surface-subtle px-4 py-2.5 text-xs sm:px-5">
                    <Flag
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent"
                      aria-hidden="true"
                    />
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-accent">
                      Milestone
                    </span>
                    <span className="min-w-0 text-ink-secondary">{phase.milestone}</span>
                  </div>
                ) : null}
              </Pane>
            );
          })}
        </div>
      )}
    </div>
  );
}
