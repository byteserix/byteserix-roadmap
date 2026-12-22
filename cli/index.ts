import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  generateChangelogFromCommits,
  generateChangelogFromRoadmap,
  suggestBumpFromCommitRecords,
  type CommitRecord,
} from "../src/lib/roadpress/changelog-gen";
import { exportAllBundles } from "../src/lib/roadpress/exporters";
import {
  fetchGitHubIssues,
  fetchGitHubProjectItems,
  fetchGitHubReleases,
  formatGitHubReleasePayload,
  issuesToRoadmapMarkdown,
  projectItemsToRoadmapMarkdown,
  publishGitHubRelease,
  releasesToChangelogMarkdown,
} from "../src/lib/roadpress/github";
import { compileRoadpress } from "../src/lib/roadpress/parser";
import { bumpSemver, type SemverBumpKind } from "../src/lib/roadpress/semver";
import { isThemePresetId } from "../src/lib/roadpress/theme";
import type { Audience, ProjectMeta, ThemeConfig } from "../src/lib/roadpress/types";
import { validateRoadpressMarkdown } from "../src/lib/roadpress/validator";

interface ParsedArgs {
  command?: string;
  flags: Map<string, string>;
  bools: Set<string>;
  help: boolean;
}

const BOOLEAN_FLAGS = new Set([
  "strict",
  "json",
  "from-git",
  "draft",
  "prerelease",
  "publish",
  "issues",
  "releases",
]);

const HELP_TEXT = `RoadPress CLI v2.0 — Compile & publish Obsidian roadmaps and changelogs

Usage:
  roadpress inspect --roadmap <path> [--changelog <path>] [--audience public|all]
  roadpress build --roadmap <path> [--changelog <path>] --out <dir> [options]
  roadpress validate --roadmap <path> [--changelog <path>] [--strict] [--json]
  roadpress changelog [--from-git] [--since <tag>] [--from-roadmap <path>] [--bump major|minor|patch] [--version <v>] [--out <file>]
  roadpress release --roadmap <path> [--changelog <path>] [--repo owner/name] [--tag vX.Y.Z] [--bump major|minor|patch] [--draft] [--prerelease] [--publish] [--json]
  roadpress import-github --repo owner/name (--issues | --releases | --project <num>) [--owner <org|user>] [--out <file>]

Build options:
  --roadmap <path>       Path to roadmap Markdown file (required)
  --changelog <path>     Path to changelog Markdown file (optional)
  --out <dir>            Output directory (writes roadmap.json, index.html, feed.xml, atom.xml, RELEASE.md)
  --audience <mode>      public (default, hides [private]/[internal]) or all
  --theme <preset>       HTML theme preset: workbench | slate | forest | amber
  --accent <#hex>        Custom accent color for standalone HTML
  --mode <light|dark>    Default color mode for standalone HTML
  --version <semver>     Override project SemVer version
  --title <text>         Override project title
  --description <text>   Override project description
  --repo <owner/name>    GitHub repository slug for commit links
  --live-url <url>       Live application URL
  --site-url <url>       Canonical site URL for RSS & Atom feed links
  -h, --help             Show this help message
`;

function parseArgs(argv: string[]): ParsedArgs {
  const flags = new Map<string, string>();
  const bools = new Set<string>();
  let command: string | undefined;
  let help = false;

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "-h" || token === "--help") {
      help = true;
      continue;
    }
    if (token.startsWith("--")) {
      const eqIndex = token.indexOf("=");
      if (eqIndex !== -1) {
        const k = token.slice(2, eqIndex);
        const v = token.slice(eqIndex + 1);
        if (BOOLEAN_FLAGS.has(k) && (v === "true" || v === "1")) {
          bools.add(k);
        } else {
          flags.set(k, v);
        }
        continue;
      }
      const key = token.slice(2);
      if (BOOLEAN_FLAGS.has(key)) {
        bools.add(key);
        continue;
      }
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) {
        throw new Error(`Missing value for flag --${key}`);
      }
      flags.set(key, next);
      i += 1;
      continue;
    }
    if (!command) {
      command = token;
    } else {
      throw new Error(`Unexpected positional argument: ${token}`);
    }
  }

  return { command, flags, bools, help };
}

function readOptionalFile(filePath: string | undefined, label: string): string | undefined {
  if (!filePath) return undefined;
  const resolved = path.resolve(filePath);
  try {
    return readFileSync(resolved, "utf8");
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to read ${label} file (${resolved}): ${message}`);
  }
}

function writeOrPrint(content: string, outPath?: string): void {
  if (!outPath) {
    process.stdout.write(content);
    return;
  }
  const dest = path.resolve(outPath);
  mkdirSync(path.dirname(dest), { recursive: true });
  writeFileSync(dest, content, "utf8");
  console.log(`Wrote ${dest} (${formatBytes(Buffer.byteLength(content, "utf8"))})`);
}

function buildMetaOverrides(flags: Map<string, string>): Partial<ProjectMeta> {
  const meta: Partial<ProjectMeta> = {};
  const title = flags.get("title");
  const description = flags.get("description");
  const repo = flags.get("repo");
  const liveUrl = flags.get("live-url");
  const siteUrl = flags.get("site-url");
  const version = flags.get("version");

  if (title) meta.title = title;
  if (description) meta.description = description;
  if (repo) meta.repo = repo;
  if (liveUrl) meta.liveUrl = liveUrl;
  if (siteUrl) meta.siteUrl = siteUrl;
  if (version) meta.version = version;

  return meta;
}

function buildThemeOverride(flags: Map<string, string>): Partial<ThemeConfig> | undefined {
  const presetRaw = flags.get("theme");
  const accent = flags.get("accent");
  const modeRaw = flags.get("mode");
  if (!presetRaw && !accent && !modeRaw) return undefined;
  const out: Partial<ThemeConfig> = {};
  if (presetRaw) {
    if (!isThemePresetId(presetRaw)) {
      throw new Error(`Invalid --theme "${presetRaw}". Expected workbench, slate, forest, or amber.`);
    }
    out.preset = presetRaw;
  }
  if (accent) out.accent = accent;
  if (modeRaw === "light" || modeRaw === "dark") out.defaultMode = modeRaw;
  return out;
}

function parseAudience(flags: Map<string, string>): Audience {
  const raw = flags.get("audience");
  if (!raw || raw === "public") return "public";
  if (raw === "all") return "all";
  throw new Error(`Invalid --audience "${raw}". Expected public or all.`);
}

function parseBump(raw: string | undefined): SemverBumpKind | undefined {
  if (!raw) return undefined;
  if (raw === "major" || raw === "minor" || raw === "patch" || raw === "prerelease") {
    return raw;
  }
  throw new Error(`Invalid --bump "${raw}". Expected major, minor, patch, or prerelease.`);
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function printSummary(
  title: string,
  stats: ReturnType<typeof compileRoadpress>["stats"],
  warnings: ReturnType<typeof compileRoadpress>["warnings"],
): void {
  console.log(`Project:   ${title}`);
  console.log(
    `Phases:    ${stats.phaseCount} (${stats.shippedPhases} shipped, ${stats.activePhases} active, ${stats.plannedPhases} planned)`,
  );
  console.log(
    `Tasks:     ${stats.doneTasks}/${stats.totalTasks} done (${stats.progressPercent}%) · ${stats.openTasks} open`,
  );
  if (stats.hiddenPrivateCount) {
    console.log(`Redacted:  ${stats.hiddenPrivateCount} private/internal items hidden`);
  }
  console.log(`Changelog: ${stats.changelogEntries} entries · ${stats.commitCount} unique commits`);
  console.log(`Warnings:  ${warnings.length}`);
  for (const warning of warnings) {
    const loc = warning.line ? `:${warning.line}` : "";
    console.log(`  [${warning.source}${loc}] ${warning.message}`);
  }
}

function readGitCommits(since?: string): CommitRecord[] {
  const args = ["log", "--format=%H%x1f%ad%x1f%s", "--date=short"];
  if (since) {
    args.push(`${since}..HEAD`);
  } else {
    args.push("-n", "40");
  }
  const stdout = execFileSync("git", args, { encoding: "utf8" });
  return stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => {
      const [sha = "", date = "", subject = ""] = line.split("\x1f");
      return { sha, date, subject };
    });
}

async function cmdValidate(parsed: ParsedArgs): Promise<number> {
  const roadmapPath = parsed.flags.get("roadmap");
  if (!roadmapPath) {
    console.error("Error: --roadmap <path> is required.");
    return 1;
  }
  const roadmapMarkdown = readOptionalFile(roadmapPath, "roadmap") ?? "";
  const changelogMarkdown = readOptionalFile(parsed.flags.get("changelog"), "changelog");
  const report = validateRoadpressMarkdown(roadmapMarkdown, changelogMarkdown);
  const strict = parsed.bools.has("strict");
  const asJson = parsed.bools.has("json");

  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(
      `Validation: ${report.valid ? "PASS" : "FAIL"} (${report.errorCount} errors, ${report.warningCount} warnings)`,
    );
    for (const issue of report.issues) {
      const loc = issue.line ? `:${issue.line}` : "";
      console.log(
        `  [${issue.severity.toUpperCase()}] [${issue.source}${loc}] (${issue.code}) ${issue.message}`,
      );
    }
  }

  if (!report.valid) return 1;
  if (strict && report.warningCount > 0) return 1;
  return 0;
}

async function cmdChangelog(parsed: ParsedArgs): Promise<number> {
  const fromGit = parsed.bools.has("from-git");
  const fromRoadmap = parsed.flags.get("from-roadmap");
  const outPath = parsed.flags.get("out");
  const bump = parseBump(parsed.flags.get("bump"));
  const explicitVersion = parsed.flags.get("version");
  const title = parsed.flags.get("title");
  const since = parsed.flags.get("since");

  if (!fromGit && !fromRoadmap) {
    console.error("Error: Pass --from-git or --from-roadmap <path>.");
    return 1;
  }

  if (fromGit) {
    const commits = readGitCommits(since);
    const chosenBump = bump ?? suggestBumpFromCommitRecords(commits);
    const version =
      explicitVersion ??
      (since ? bumpSemver(since, chosenBump) : undefined);
    const md = generateChangelogFromCommits(commits, { version, title });
    writeOrPrint(md, outPath);
    return 0;
  }

  const roadmapMarkdown = readOptionalFile(fromRoadmap, "roadmap") ?? "";
  const doc = compileRoadpress({ roadmapMarkdown });
  const baseVersion = explicitVersion ?? doc.meta.version ?? "0.1.0";
  const version = bump && !explicitVersion ? bumpSemver(baseVersion, bump) : baseVersion;
  const md = generateChangelogFromRoadmap(doc, { version, title });
  writeOrPrint(md, outPath);
  return 0;
}

async function cmdRelease(parsed: ParsedArgs): Promise<number> {
  const roadmapPath = parsed.flags.get("roadmap");
  if (!roadmapPath) {
    console.error("Error: --roadmap <path> is required.");
    return 1;
  }
  const roadmapMarkdown = readOptionalFile(roadmapPath, "roadmap") ?? "";
  const changelogMarkdown = readOptionalFile(parsed.flags.get("changelog"), "changelog");
  const meta = buildMetaOverrides(parsed.flags);
  const doc = compileRoadpress({ roadmapMarkdown, changelogMarkdown, meta, audience: "public" });

  const payload = formatGitHubReleasePayload(doc, {
    tag: parsed.flags.get("tag"),
    bump: parseBump(parsed.flags.get("bump")),
    draft: parsed.bools.has("draft"),
    prerelease: parsed.bools.has("prerelease"),
  });

  if (parsed.bools.has("publish")) {
    const repo = parsed.flags.get("repo") ?? doc.meta.repo;
    if (!repo) {
      throw new Error("--repo <owner/name> (or repo frontmatter) is required with --publish.");
    }
    const token = process.env.GITHUB_TOKEN ?? "";
    const created = await publishGitHubRelease(repo, payload, token);
    if (parsed.bools.has("json")) {
      console.log(JSON.stringify(created, null, 2));
    } else {
      console.log(`Published GitHub Release ${created.tag_name}: ${created.html_url}`);
    }
    return 0;
  }

  if (parsed.bools.has("json")) {
    console.log(JSON.stringify(payload, null, 2));
  } else {
    console.log(`Dry-run Release: ${payload.tag_name} — ${payload.name} (draft=${payload.draft}, prerelease=${payload.prerelease})\n`);
    console.log(payload.body);
  }
  return 0;
}

async function cmdImportGitHub(parsed: ParsedArgs): Promise<number> {
  const repo = parsed.flags.get("repo");
  const projectRaw = parsed.flags.get("project");
  const outPath = parsed.flags.get("out");
  const token = process.env.GITHUB_TOKEN;

  if (projectRaw) {
    const owner = parsed.flags.get("owner") ?? repo?.split("/")[0];
    if (!owner) {
      throw new Error("--owner <org|user> is required when using --project.");
    }
    const num = Number.parseInt(projectRaw, 10);
    if (!Number.isFinite(num) || num <= 0) {
      throw new Error(`Invalid --project number: "${projectRaw}"`);
    }
    const proj = await fetchGitHubProjectItems(owner, num, token ?? "");
    const md = projectItemsToRoadmapMarkdown(proj.title, proj.items);
    writeOrPrint(md, outPath);
    return 0;
  }

  if (!repo) {
    console.error("Error: --repo <owner/name> is required for import-github.");
    return 1;
  }

  if (parsed.bools.has("releases")) {
    const releases = await fetchGitHubReleases(repo, token);
    const md = releasesToChangelogMarkdown(releases, `${repo} Releases`);
    writeOrPrint(md, outPath);
    return 0;
  }

  if (parsed.bools.has("issues")) {
    const issues = await fetchGitHubIssues(repo, { state: "all", token });
    const md = issuesToRoadmapMarkdown(issues, { title: `${repo} Roadmap`, repo });
    writeOrPrint(md, outPath);
    return 0;
  }

  console.error("Error: Specify --issues, --releases, or --project <number>.");
  return 1;
}

async function main(): Promise<number> {
  let parsed: ParsedArgs;
  try {
    parsed = parseArgs(process.argv.slice(2));
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Error: ${message}\n`);
    console.error(HELP_TEXT);
    return 1;
  }

  if (parsed.help || !parsed.command) {
    console.log(HELP_TEXT);
    return parsed.help ? 0 : 1;
  }

  try {
    if (parsed.command === "validate") return await cmdValidate(parsed);
    if (parsed.command === "changelog") return await cmdChangelog(parsed);
    if (parsed.command === "release") return await cmdRelease(parsed);
    if (parsed.command === "import-github") return await cmdImportGitHub(parsed);

    if (parsed.command !== "inspect" && parsed.command !== "build") {
      console.error(`Error: Unknown command "${parsed.command}".\n`);
      console.error(HELP_TEXT);
      return 1;
    }

    const roadmapPath = parsed.flags.get("roadmap");
    if (!roadmapPath) {
      console.error("Error: --roadmap <path> is required.");
      return 1;
    }
    const changelogPath = parsed.flags.get("changelog");
    const outDir = parsed.flags.get("out");
    if (parsed.command === "build" && !outDir) {
      console.error("Error: --out <dir> is required for the build command.");
      return 1;
    }

    const roadmapMarkdown = readOptionalFile(roadmapPath, "roadmap");
    if (roadmapMarkdown === undefined) {
      throw new Error("Roadmap file content could not be read.");
    }
    const changelogMarkdown = readOptionalFile(changelogPath, "changelog");
    const audience = parseAudience(parsed.flags);
    const theme = buildThemeOverride(parsed.flags);

    const doc = compileRoadpress({
      roadmapMarkdown,
      changelogMarkdown,
      meta: buildMetaOverrides(parsed.flags),
      audience,
      theme,
    });

    printSummary(doc.meta.title, doc.stats, doc.warnings);

    if (parsed.command === "inspect") {
      console.log("");
      for (const phase of doc.phases) {
        console.log(
          `  ${phase.index}  [${phase.status.padEnd(7)}]  ${String(phase.doneCount).padStart(2)}/${String(phase.totalCount).padEnd(2)}  ${phase.progressPercent}%  ${phase.title}`,
        );
      }
      return 0;
    }

    const targetDir = path.resolve(outDir as string);
    mkdirSync(targetDir, { recursive: true });
    const bundle = exportAllBundles(doc, { theme });

    const outputs: Array<{ filename: string; content: string }> = [
      { filename: "roadmap.json", content: bundle.json },
      { filename: "index.html", content: bundle.html },
      { filename: "feed.xml", content: bundle.rss },
      { filename: "atom.xml", content: bundle.atom },
      { filename: "RELEASE.md", content: bundle.markdown },
    ];

    console.log(`\nArtifacts written to ${targetDir}:`);
    for (const output of outputs) {
      const dest = path.join(targetDir, output.filename);
      writeFileSync(dest, output.content, "utf8");
      console.log(
        `  - ${output.filename.padEnd(14)} ${formatBytes(Buffer.byteLength(output.content, "utf8"))}`,
      );
    }

    return 0;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Error: ${message}`);
    return 1;
  }
}

main().then((code) => {
  process.exitCode = code;
});
