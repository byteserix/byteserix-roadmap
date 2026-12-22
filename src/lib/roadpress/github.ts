import { exportReleaseMarkdown } from "./exporters";
import { bumpSemver, type SemverBumpKind } from "./semver";
import type { CompiledRoadmapDocument } from "./types";

export interface GitHubReleaseInput {
  tag_name: string;
  name?: string | null;
  body?: string | null;
  published_at?: string | null;
  created_at?: string;
  draft?: boolean;
  prerelease?: boolean;
  html_url?: string;
}

export interface GitHubIssueInput {
  number: number;
  title: string;
  state: "open" | "closed";
  labels?: Array<{ name: string } | string>;
  milestone?: { title: string } | null;
  html_url?: string;
  pull_request?: unknown;
}

export interface GitHubProjectItemInput {
  title: string;
  status?: string;
  done?: boolean;
  issueNumber?: number;
  labels?: string[];
}

export interface GitHubReleasePayload {
  tag_name: string;
  name: string;
  body: string;
  draft: boolean;
  prerelease: boolean;
}

export function normalizeRepoSlug(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw
    .trim()
    .replace(/^https?:\/\/github\.com\//i, "")
    .replace(/\.git$/i, "")
    .replace(/^\/+|\/+$/g, "");
  return /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(cleaned) ? cleaned : undefined;
}

export function formatGitHubReleasePayload(
  doc: CompiledRoadmapDocument,
  options: {
    tag?: string;
    bump?: SemverBumpKind;
    draft?: boolean;
    prerelease?: boolean;
  } = {},
): GitHubReleasePayload {
  const baseVersion = doc.meta.version ?? doc.stats.latestVersion ?? "0.1.0";
  const computedVersion = options.bump
    ? bumpSemver(baseVersion, options.bump)
    : baseVersion;
  const rawTag = options.tag?.trim() || computedVersion;
  const tag_name = rawTag.startsWith("v") ? rawTag : `v${rawTag}`;
  const name = `${doc.meta.title} ${tag_name}`;

  const body = exportReleaseMarkdown({
    ...doc,
    meta: { ...doc.meta, version: tag_name.replace(/^v/, "") },
  });

  return {
    tag_name,
    name,
    body,
    draft: Boolean(options.draft),
    prerelease: Boolean(options.prerelease) || tag_name.includes("-"),
  };
}

export function releasesToChangelogMarkdown(
  releases: ReadonlyArray<GitHubReleaseInput>,
  title = "Release Changelog",
): string {
  const lines: string[] = [
    "---",
    `title: "${title}"`,
    "tags:",
    "  - changelog",
    "  - releases",
    "---",
    "",
    `# ${title}`,
    "",
  ];

  const sorted = [...releases]
    .filter((r) => !r.draft)
    .sort((a, b) => {
      const da = a.published_at ?? a.created_at ?? "";
      const db = b.published_at ?? b.created_at ?? "";
      return db.localeCompare(da);
    });

  for (const rel of sorted) {
    const date = (rel.published_at ?? rel.created_at ?? new Date().toISOString()).slice(0, 10);
    const heading = rel.name?.trim()
      ? `${rel.tag_name} — ${rel.name.trim().replace(rel.tag_name, "").replace(/^[—–\-:\s]+/, "").trim()}`
      : rel.tag_name;
    const cleanHeading = heading.replace(/\s*—\s*$/, "");
    lines.push(`## ${date} — ${cleanHeading}`, "");

    const bodyLines = (rel.body ?? "")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (bodyLines.length === 0) {
      lines.push("### Notes", `- Released ${rel.tag_name}`, "");
      continue;
    }

    let wroteSection = false;
    for (const line of bodyLines) {
      if (line.startsWith("### ")) {
        lines.push(line);
        wroteSection = true;
      } else if (line.startsWith("## ")) {
        lines.push(`### ${line.slice(3).trim()}`);
        wroteSection = true;
      } else if (/^[-*+]\s+/.test(line)) {
        if (!wroteSection) {
          lines.push("### Changed");
          wroteSection = true;
        }
        lines.push(line);
      } else {
        if (!wroteSection) {
          lines.push("### Notes");
          wroteSection = true;
        }
        lines.push(`- ${line}`);
      }
    }
    lines.push("");
  }

  return lines.join("\n").trim() + "\n";
}

function labelToCategory(labels: Array<{ name: string } | string> | undefined): string | undefined {
  if (!labels) return undefined;
  const names = labels.map((l) => (typeof l === "string" ? l : l.name).toLowerCase());
  if (names.some((n) => n.includes("bug") || n.includes("fix"))) return "bug";
  if (names.some((n) => n.includes("feat") || n.includes("enhancement"))) return "feature";
  if (names.some((n) => n.includes("doc"))) return "docs";
  if (names.some((n) => n.includes("infra") || n.includes("ci"))) return "infra";
  if (names.some((n) => n.includes("design") || n.includes("ui"))) return "design";
  if (names.some((n) => n.includes("security"))) return "security";
  if (names.some((n) => n.includes("api"))) return "api";
  if (names.some((n) => n.includes("cli"))) return "cli";
  return undefined;
}

export function issuesToRoadmapMarkdown(
  issues: ReadonlyArray<GitHubIssueInput>,
  options: { title?: string; repo?: string } = {},
): string {
  const title = options.title ?? "GitHub Issues Roadmap";
  const lines: string[] = [
    "---",
    `title: "${title}"`,
    ...(options.repo ? [`repo: ${options.repo}`] : []),
    "tags:",
    "  - roadmap",
    "  - github-issues",
    "---",
    "",
    `# ${title}`,
    "",
  ];

  const pureIssues = issues.filter((i) => !i.pull_request);
  const grouped = new Map<string, GitHubIssueInput[]>();

  for (const issue of pureIssues) {
    const groupName = issue.milestone?.title?.trim() || (issue.state === "closed" ? "Shipped" : "Backlog");
    const list = grouped.get(groupName) ?? [];
    list.push(issue);
    grouped.set(groupName, list);
  }

  let idx = 1;
  for (const [group, items] of grouped.entries()) {
    const allDone = items.length > 0 && items.every((i) => i.state === "closed");
    const suffix = allDone ? " (Shipped)" : "";
    lines.push(`## Phase ${idx} — ${group}${suffix}`, "");
    for (const issue of items) {
      const box = issue.state === "closed" ? "x" : " ";
      const cat = labelToCategory(issue.labels);
      const catTag = cat ? ` [${cat}]` : "";
      lines.push(`- [${box}] ${issue.title} #${issue.number}${catTag}`);
    }
    lines.push("");
    idx += 1;
  }

  if (pureIssues.length === 0) {
    lines.push("## Phase 1 — Backlog", "", "- [ ] No issues imported yet", "");
  }

  return lines.join("\n").trim() + "\n";
}

export function projectItemsToRoadmapMarkdown(
  projectTitle: string,
  items: ReadonlyArray<GitHubProjectItemInput>,
): string {
  const grouped = new Map<string, GitHubProjectItemInput[]>();
  for (const item of items) {
    const col = item.status?.trim() || (item.done ? "Done" : "Planned");
    const list = grouped.get(col) ?? [];
    list.push(item);
    grouped.set(col, list);
  }

  const lines: string[] = [
    "---",
    `title: "${projectTitle}"`,
    "tags:",
    "  - roadmap",
    "  - github-projects",
    "---",
    "",
    `# ${projectTitle}`,
    "",
  ];

  let idx = 1;
  for (const [status, list] of grouped.entries()) {
    lines.push(`## Phase ${idx} — ${status}`, "");
    for (const item of list) {
      const isDone =
        item.done ?? /done|shipped|complete|closed/i.test(item.status ?? "");
      const cat = labelToCategory(item.labels);
      const catTag = cat ? ` [${cat}]` : "";
      const ref = item.issueNumber ? ` #${item.issueNumber}` : "";
      lines.push(`- [${isDone ? "x" : " "}] ${item.title}${ref}${catTag}`);
    }
    lines.push("");
    idx += 1;
  }

  return lines.join("\n").trim() + "\n";
}

function githubHeaders(token?: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "byteserix-roadpress/2.0",
  };
  if (token?.trim()) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }
  return headers;
}

export async function fetchGitHubReleases(
  repo: string,
  token?: string,
): Promise<GitHubReleaseInput[]> {
  const slug = normalizeRepoSlug(repo);
  if (!slug) throw new Error(`Invalid GitHub repo slug: "${repo}"`);
  const res = await fetch(`https://api.github.com/repos/${slug}/releases?per_page=30`, {
    headers: githubHeaders(token),
  });
  if (!res.ok) {
    throw new Error(`GitHub Releases fetch failed (${res.status} ${res.statusText})`);
  }
  return (await res.json()) as GitHubReleaseInput[];
}

export async function fetchGitHubIssues(
  repo: string,
  options: { state?: "open" | "closed" | "all"; token?: string } = {},
): Promise<GitHubIssueInput[]> {
  const slug = normalizeRepoSlug(repo);
  if (!slug) throw new Error(`Invalid GitHub repo slug: "${repo}"`);
  const state = options.state ?? "all";
  const res = await fetch(
    `https://api.github.com/repos/${slug}/issues?state=${state}&per_page=100`,
    { headers: githubHeaders(options.token) },
  );
  if (!res.ok) {
    throw new Error(`GitHub Issues fetch failed (${res.status} ${res.statusText})`);
  }
  return (await res.json()) as GitHubIssueInput[];
}

export async function fetchGitHubProjectItems(
  owner: string,
  projectNumber: number,
  token: string,
): Promise<{ title: string; items: GitHubProjectItemInput[] }> {
  if (!token.trim()) {
    throw new Error("GITHUB_TOKEN is required to query GitHub Projects v2 GraphQL API.");
  }
  const query = `
    query($owner: String!, $number: Int!) {
      organization(login: $owner) {
        projectV2(number: $number) {
          title
          items(first: 100) {
            nodes {
              fieldValueByName(name: "Status") {
                ... on ProjectV2ItemFieldSingleSelectValue { name }
              }
              content {
                ... on Issue { title number state labels(first: 5) { nodes { name } } }
                ... on DraftIssue { title }
              }
            }
          }
        }
      }
      user(login: $owner) {
        projectV2(number: $number) {
          title
          items(first: 100) {
            nodes {
              fieldValueByName(name: "Status") {
                ... on ProjectV2ItemFieldSingleSelectValue { name }
              }
              content {
                ... on Issue { title number state labels(first: 5) { nodes { name } } }
                ... on DraftIssue { title }
              }
            }
          }
        }
      }
    }
  `;

  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      ...githubHeaders(token),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query, variables: { owner, number: projectNumber } }),
  });
  if (!res.ok) {
    throw new Error(`GitHub Projects GraphQL failed (${res.status} ${res.statusText})`);
  }
  const json = (await res.json()) as {
    data?: {
      organization?: { projectV2?: { title: string; items?: { nodes: Array<{ fieldValueByName?: { name?: string }; content?: { title?: string; number?: number; state?: string; labels?: { nodes: Array<{ name: string }> } } }> } } };
      user?: { projectV2?: { title: string; items?: { nodes: Array<{ fieldValueByName?: { name?: string }; content?: { title?: string; number?: number; state?: string; labels?: { nodes: Array<{ name: string }> } } }> } } };
    };
  };
  const project = json.data?.organization?.projectV2 ?? json.data?.user?.projectV2;
  if (!project) {
    throw new Error(`GitHub Project #${projectNumber} not found for owner "${owner}".`);
  }
  const items: GitHubProjectItemInput[] = (project.items?.nodes ?? [])
    .filter((n) => Boolean(n.content?.title))
    .map((n) => ({
      title: n.content?.title ?? "Untitled",
      status: n.fieldValueByName?.name,
      done: n.content?.state === "CLOSED",
      issueNumber: n.content?.number,
      labels: n.content?.labels?.nodes.map((l) => l.name),
    }));

  return { title: project.title, items };
}

export async function publishGitHubRelease(
  repo: string,
  payload: GitHubReleasePayload,
  token: string,
): Promise<{ html_url: string; tag_name: string }> {
  const slug = normalizeRepoSlug(repo);
  if (!slug) throw new Error(`Invalid GitHub repo slug: "${repo}"`);
  if (!token.trim()) throw new Error("GITHUB_TOKEN is required to publish a GitHub Release.");

  const res = await fetch(`https://api.github.com/repos/${slug}/releases`, {
    method: "POST",
    headers: {
      ...githubHeaders(token),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`GitHub Release publish failed (${res.status}): ${errText}`);
  }
  const data = (await res.json()) as { html_url: string; tag_name: string };
  return { html_url: data.html_url, tag_name: data.tag_name };
}
