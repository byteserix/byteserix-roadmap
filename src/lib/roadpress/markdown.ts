import yaml from "js-yaml";
import type { ParseWarning } from "./types";

export interface FrontmatterResult {
  frontmatter: Record<string, unknown>;
  body: string;
  lineOffset: number;
  warnings: ParseWarning[];
}

export interface WikilinkResult {
  text: string;
  links: string[];
}

export interface CalloutBlock {
  type: string;
  title?: string;
  body: string;
}

const FRONTMATTER_REGEX = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;
const UNCLOSED_FRONTMATTER_REGEX = /^---\r?\n([\s\S]*)$/;
const WIKILINK_REGEX = /\[\[([^\]|\\]+?)(?:\\?\|([^\]]+?))?\]\]/g;
const COMMIT_BACKTICK_REGEX = /`([0-9a-f]{7,40})`/g;
const CALLOUT_HEADER_REGEX = /^>\s*\[!([a-zA-Z0-9_-]+)\][+-]?\s*(.*)$/;

function normalizeLineEndings(raw: string): string {
  return raw.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Parses YAML frontmatter at the top of a Markdown document using js-yaml.
 * Uses JSON_SCHEMA so dates stay deterministic ISO strings rather than Date objects.
 */
export function parseFrontmatter(raw: string): FrontmatterResult {
  const normalized = normalizeLineEndings(raw);
  const warnings: ParseWarning[] = [];

  if (!normalized.startsWith("---\n") && normalized !== "---") {
    return { frontmatter: {}, body: normalized, lineOffset: 0, warnings };
  }

  const match = FRONTMATTER_REGEX.exec(normalized);
  if (!match) {
    if (UNCLOSED_FRONTMATTER_REGEX.test(normalized)) {
      warnings.push({
        source: "frontmatter",
        line: 1,
        message: "Unclosed YAML frontmatter block; treating entire file as body.",
      });
    }
    return { frontmatter: {}, body: normalized, lineOffset: 0, warnings };
  }

  const yamlSource = match[1];
  const fullMatch = match[0];
  const body = normalized.slice(fullMatch.length);
  const lineOffset = fullMatch.endsWith("\n")
    ? fullMatch.split("\n").length - 1
    : fullMatch.split("\n").length;

  if (!yamlSource.trim()) {
    return { frontmatter: {}, body, lineOffset, warnings };
  }

  try {
    const parsed = yaml.load(yamlSource, { schema: yaml.JSON_SCHEMA });
    if (parsed === null || parsed === undefined) {
      return { frontmatter: {}, body, lineOffset, warnings };
    }
    if (!isPlainRecord(parsed)) {
      warnings.push({
        source: "frontmatter",
        line: 1,
        message: "Frontmatter must be a YAML mapping/object; ignoring parsed value.",
      });
      return { frontmatter: {}, body, lineOffset, warnings };
    }
    return { frontmatter: parsed, body, lineOffset, warnings };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    warnings.push({
      source: "frontmatter",
      line: 1,
      message: `Failed to parse YAML frontmatter: ${message}`,
    });
    return { frontmatter: {}, body, lineOffset, warnings };
  }
}

/**
 * Strips Obsidian inline and block comments (`%% ... %%`).
 */
export function stripObsidianComments(text: string): string {
  const withoutComments = text.replace(/%%[\s\S]*?%%/g, "");
  return withoutComments
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/g, ""))
    .join("\n");
}

/**
 * Resolves Obsidian wikilinks:
 * - `[[Note|Label]]` or `[[Note\|Label]]` -> `Label`
 * - `[[Note]]` -> `Note`
 * Collects unique original link targets.
 */
export function resolveWikilinks(text: string): WikilinkResult {
  const links: string[] = [];
  const seen = new Set<string>();

  const resolved = text.replace(WIKILINK_REGEX, (_match, rawTarget: string, rawLabel?: string) => {
    const target = rawTarget.replace(/\\+$/g, "").trim();
    const label = rawLabel ? rawLabel.trim() : target;
    if (target && !seen.has(target)) {
      seen.add(target);
      links.push(target);
    }
    return label;
  });

  return { text: resolved, links };
}

/**
 * Cleans Obsidian inline syntax (wikilinks, `==highlight==` markers, comments, trailing whitespace).
 */
export function cleanObsidianInline(text: string): string {
  const noComments = stripObsidianComments(text);
  const { text: resolved } = resolveWikilinks(noComments);
  return resolved
    .replace(/==([^=\n]+)==/g, "$1")
    .replace(/[ \t]+$/g, "")
    .trim();
}

/**
 * Extracts unique 7-40 character lowercase hex commit SHAs wrapped in backticks.
 */
export function extractCommitShas(text: string): string[] {
  const commits: string[] = [];
  const seen = new Set<string>();
  COMMIT_BACKTICK_REGEX.lastIndex = 0;

  let match = COMMIT_BACKTICK_REGEX.exec(text);
  while (match !== null) {
    const sha = match[1];
    if (!seen.has(sha)) {
      seen.add(sha);
      commits.push(sha);
    }
    match = COMMIT_BACKTICK_REGEX.exec(text);
  }

  return commits;
}

/**
 * Converts Markdown/Obsidian text to clean plain text for RSS feeds and summaries.
 */
export function stripMarkdownFormatting(text: string): string {
  const { text: resolved } = resolveWikilinks(stripObsidianComments(text));
  return resolved
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/==([^=\n]+)==/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/\*([^*\n]+)\*/g, "$1")
    .replace(/(^|\s)_([^_\n]+)_(\s|$)/g, "$1$2$3")
    .replace(/~~([^~]+)~~/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^>\s?/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Extracts Obsidian callout blocks (`> [!type] optional title`).
 */
export function extractCallouts(text: string): CalloutBlock[] {
  const lines = normalizeLineEndings(text).split("\n");
  const callouts: CalloutBlock[] = [];

  let i = 0;
  while (i < lines.length) {
    const headerMatch = CALLOUT_HEADER_REGEX.exec(lines[i]);
    if (!headerMatch) {
      i += 1;
      continue;
    }

    const type = headerMatch[1].toLowerCase();
    const rawTitle = headerMatch[2].trim();
    const bodyLines: string[] = [];
    i += 1;

    while (i < lines.length && /^>\s?/.test(lines[i])) {
      bodyLines.push(lines[i].replace(/^>\s?/, ""));
      i += 1;
    }

    const callout: CalloutBlock = {
      type,
      body: bodyLines.join("\n").trim(),
    };
    if (rawTitle) {
      callout.title = cleanObsidianInline(rawTitle);
    }
    callouts.push(callout);
  }

  return callouts;
}

/**
 * Transliterates Turkish characters and produces a clean lowercase URL/ID slug.
 */
export function slugify(input: string): string {
  const map: Record<string, string> = {
    ç: "c",
    Ç: "c",
    ğ: "g",
    Ğ: "g",
    ı: "i",
    İ: "i",
    ö: "o",
    Ö: "o",
    ş: "s",
    Ş: "s",
    ü: "u",
    Ü: "u",
  };
  const replaced = input.replace(/[çÇğĞıİöÖşŞüÜ]/g, (ch) => map[ch] ?? ch);
  return replaced
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
