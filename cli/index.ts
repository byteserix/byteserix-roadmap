import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { exportAllBundles } from "../src/lib/roadpress/exporters";
import { compileRoadpress } from "../src/lib/roadpress/parser";
import type { ProjectMeta } from "../src/lib/roadpress/types";

interface ParsedArgs {
  command?: string;
  flags: Map<string, string>;
  help: boolean;
}

const HELP_TEXT = `RoadPress CLI — Compile Obsidian roadmap & changelog notes into public artifacts

Usage:
  roadpress inspect --roadmap <path> [--changelog <path>]
  roadpress build --roadmap <path> [--changelog <path>] --out <dir> [options]

Options:
  --roadmap <path>       Path to roadmap Markdown file (required)
  --changelog <path>     Path to changelog Markdown file (optional)
  --out <dir>            Output directory for build command (required for build)
  --title <text>         Override project title
  --description <text>   Override project description
  --repo <owner/name>    GitHub repository slug for commit links
  --live-url <url>       Live application URL
  --site-url <url>       Canonical site URL for RSS feed links
  -h, --help             Show this help message
`;

function parseArgs(argv: string[]): ParsedArgs {
  const flags = new Map<string, string>();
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
        flags.set(token.slice(2, eqIndex), token.slice(eqIndex + 1));
      } else {
        const key = token.slice(2);
        const next = argv[i + 1];
        if (!next || next.startsWith("--")) {
          throw new Error(`Missing value for flag --${key}`);
        }
        flags.set(key, next);
        i += 1;
      }
      continue;
    }
    if (!command) {
      command = token;
    } else {
      throw new Error(`Unexpected positional argument: ${token}`);
    }
  }

  return { command, flags, help };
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

function buildMetaOverrides(flags: Map<string, string>): Partial<ProjectMeta> {
  const meta: Partial<ProjectMeta> = {};
  const title = flags.get("title");
  const description = flags.get("description");
  const repo = flags.get("repo");
  const liveUrl = flags.get("live-url");
  const siteUrl = flags.get("site-url");

  if (title) meta.title = title;
  if (description) meta.description = description;
  if (repo) meta.repo = repo;
  if (liveUrl) meta.liveUrl = liveUrl;
  if (siteUrl) meta.siteUrl = siteUrl;

  return meta;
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
  console.log(`Changelog: ${stats.changelogEntries} entries · ${stats.commitCount} unique commits`);
  console.log(`Warnings:  ${warnings.length}`);
  for (const warning of warnings) {
    const loc = warning.line ? `:${warning.line}` : "";
    console.log(`  [${warning.source}${loc}] ${warning.message}`);
  }
}

function main(): number {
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

  if (parsed.command !== "inspect" && parsed.command !== "build") {
    console.error(`Error: Unknown command "${parsed.command}". Expected "inspect" or "build".\n`);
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

  try {
    const roadmapMarkdown = readOptionalFile(roadmapPath, "roadmap");
    if (roadmapMarkdown === undefined) {
      throw new Error("Roadmap file content could not be read.");
    }
    const changelogMarkdown = readOptionalFile(changelogPath, "changelog");
    const doc = compileRoadpress({
      roadmapMarkdown,
      changelogMarkdown,
      meta: buildMetaOverrides(parsed.flags),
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
    const bundle = exportAllBundles(doc);

    const outputs: Array<{ filename: string; content: string }> = [
      { filename: "roadmap.json", content: bundle.json },
      { filename: "index.html", content: bundle.html },
      { filename: "feed.xml", content: bundle.rss },
      { filename: "RELEASE.md", content: bundle.markdown },
    ];

    console.log(`\nArtifacts written to ${targetDir}:`);
    for (const output of outputs) {
      const dest = path.join(targetDir, output.filename);
      writeFileSync(dest, output.content, "utf8");
      const bytes = Buffer.byteLength(output.content, "utf8");
      console.log(`  - ${output.filename.padEnd(14)} ${formatBytes(bytes)}`);
    }

    return 0;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Error: ${message}`);
    return 1;
  }
}

process.exitCode = main();
