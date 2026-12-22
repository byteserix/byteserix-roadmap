import { inferBumpFromCommits, type SemverBumpKind } from "./semver";
import type { CompiledRoadmapDocument } from "./types";

export interface CommitRecord {
  sha: string;
  subject: string;
  body?: string;
  date?: string;
}

export interface ParsedConventionalCommit {
  type: string;
  scope?: string;
  breaking: boolean;
  description: string;
  section: "Breaking" | "Added" | "Fixed" | "Changed" | "Notes";
}

const CONVENTIONAL_RE =
  /^([a-z]+)(?:\(([^)]+)\))?(!)?:\s*(.+)$/i;

export function parseConventionalCommit(
  subject: string,
  body = "",
): ParsedConventionalCommit {
  const trimmed = subject.trim();
  const match = CONVENTIONAL_RE.exec(trimmed);
  const hasBreakingFooter = /BREAKING[ -]CHANGE:/i.test(body);

  if (!match) {
    return {
      type: "other",
      breaking: hasBreakingFooter,
      description: trimmed,
      section: hasBreakingFooter ? "Breaking" : "Notes",
    };
  }

  const type = match[1].toLowerCase();
  const scope = match[2]?.trim();
  const breaking = Boolean(match[3]) || hasBreakingFooter;
  const description = match[4].trim();

  let section: ParsedConventionalCommit["section"] = "Notes";
  if (breaking) {
    section = "Breaking";
  } else if (type === "feat") {
    section = "Added";
  } else if (type === "fix") {
    section = "Fixed";
  } else if (type === "perf" || type === "refactor" || type === "style") {
    section = "Changed";
  }

  return { type, scope, breaking, description, section };
}

export function suggestBumpFromCommitRecords(
  commits: ReadonlyArray<CommitRecord>,
): SemverBumpKind {
  return inferBumpFromCommits(
    commits.map((c) => (c.body ? `${c.subject}\n${c.body}` : c.subject)),
  );
}

export interface GenerateChangelogOptions {
  version?: string;
  date?: string;
  title?: string;
}

export function generateChangelogFromCommits(
  commits: ReadonlyArray<CommitRecord>,
  options: GenerateChangelogOptions = {},
): string {
  const date =
    options.date ??
    commits[0]?.date?.slice(0, 10) ??
    new Date().toISOString().slice(0, 10);
  const versionTag = options.version
    ? options.version.startsWith("v")
      ? options.version
      : `v${options.version}`
    : undefined;
  const title =
    options.title ?? (versionTag ? `${versionTag} Release` : "Release Notes");

  const groups: Record<
    ParsedConventionalCommit["section"],
    Array<{ line: string; sha: string }>
  > = {
    Breaking: [],
    Added: [],
    Changed: [],
    Fixed: [],
    Notes: [],
  };

  for (const commit of commits) {
    const parsed = parseConventionalCommit(commit.subject, commit.body);
    const prefix = parsed.scope ? `**${parsed.scope}:** ` : "";
    const shortSha = commit.sha ? commit.sha.slice(0, 7) : "";
    const shaPart = shortSha ? ` (\`${shortSha}\`)` : "";
    groups[parsed.section].push({
      line: `${prefix}${parsed.description}${shaPart}`,
      sha: shortSha,
    });
  }

  const lines: string[] = [`## ${date} — ${title}`, ""];
  const order: ReadonlyArray<ParsedConventionalCommit["section"]> = [
    "Breaking",
    "Added",
    "Changed",
    "Fixed",
    "Notes",
  ];

  for (const section of order) {
    const items = groups[section];
    if (items.length === 0) continue;
    lines.push(`### ${section}`);
    for (const item of items) {
      lines.push(`- ${item.line}`);
    }
    lines.push("");
  }

  return lines.join("\n").trim() + "\n";
}

export function generateChangelogFromRoadmap(
  doc: CompiledRoadmapDocument,
  options: GenerateChangelogOptions = {},
): string {
  const date = options.date ?? doc.generatedAt.slice(0, 10);
  const rawVer = options.version ?? doc.meta.version;
  const versionTag = rawVer
    ? rawVer.startsWith("v")
      ? rawVer
      : `v${rawVer}`
    : undefined;
  const title =
    options.title ??
    (versionTag ? `${versionTag} — Shipped Roadmap Update` : "Shipped Roadmap Update");

  const lines: string[] = [`## ${date} — ${title}`, ""];
  let addedCount = 0;

  for (const phase of doc.phases) {
    const doneItems = phase.items.filter((i) => i.done);
    if (doneItems.length === 0) continue;
    lines.push(`### Added — ${phase.title}`);
    for (const item of doneItems) {
      const shaSuffix =
        item.commits.length > 0
          ? ` (${item.commits.map((s) => `\`${s.slice(0, 7)}\``).join(", ")})`
          : "";
      lines.push(`- ${item.text}${shaSuffix}`);
      addedCount += 1;
    }
    lines.push("");
  }

  if (addedCount === 0) {
    lines.push("### Notes", "- No completed roadmap tasks found yet.", "");
  }

  return lines.join("\n").trim() + "\n";
}
