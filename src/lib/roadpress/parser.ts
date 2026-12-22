import {
  cleanObsidianInline,
  extractCommitShas,
  parseFrontmatter,
  resolveWikilinks,
  slugify,
} from "./markdown";
import { extractSemverFromText } from "./semver";
import { isThemePresetId, isValidHexColor } from "./theme";
import { filterDocumentByAudience } from "./visibility";
import type {
  ChangelogCategory,
  ChangelogEntry,
  ChangelogSection,
  CompileInput,
  CompiledRoadmapDocument,
  ParseWarning,
  PhaseStatus,
  ProjectMeta,
  RoadmapItem,
  RoadmapPhase,
  RoadmapStats,
  ThemeConfig,
  Visibility,
} from "./types";

export interface ParsedRoadmap {
  meta: Partial<ProjectMeta>;
  phases: RoadmapPhase[];
  warnings: ParseWarning[];
}

export interface ParsedChangelog {
  meta: Partial<ProjectMeta>;
  entries: ChangelogEntry[];
  warnings: ParseWarning[];
}

const DEFAULT_GENERATED_AT = "2026-12-21T00:00:00Z";

const FENCE_REGEX = /^\s*(`{3,}|~{3,})/;
const H2_REGEX = /^##\s+(.+)$/;
const H3_REGEX = /^###\s+(.+)$/;
const CHECKLIST_REGEX = /^\s*[-*+]\s+\[([ xX])\]\s+(.+)$/;
const BULLET_REGEX = /^(\s*)[-*+]\s+(.+)$/;
const HORIZONTAL_RULE_REGEX = /^\s*(?:---+|\*\*\*+|___+)\s*$/;
const MILESTONE_REGEX =
  /^\*\*(?:kilometre\s+ta[şs][ıi]|milestone)(?:\s*\(([^)]*)\))?\s*:?\*\*\s*:?\s*(.+)$/i;
const CHANGELOG_HEADING_REGEX = /^(\d{4}-\d{2}-\d{2})\s*(?:[—–\-:]\s*(.+))?$/;
const PHASE_PREFIX_REGEX = /^(?:faz|phase)\s*(\d+)\s*[—–\-:]\s*(.+)$/i;
const NUMBERED_PHASE_REGEX = /^(\d+)[.)]\s+(.+)$/;

const SHIPPED_STATUS_REGEX =
  /(?:^|[\s([—–\-:,/])(?:tamamland[ıi]|shipped|done|live|released)(?:$|[\s)\],.!;:—–\-/])/i;
const ACTIVE_STATUS_REGEX =
  /(?:^|[\s([—–\-:,/])(?:aktif|active|in\s+progress|current|devam\s+ediyor)(?:$|[\s)\],.!;:—–\-/])/i;
const TRAILING_STATUS_PAREN_REGEX =
  /\s*\((?:tamamland[ıi]|shipped|done|live|released|aktif|active|in\s+progress|current|planlanan|planned|ufuk|horizon|upcoming|backlog|future)\)\s*$/i;

function padPhaseIndex(num: number): string {
  return String(num).padStart(2, "0");
}

function asTrimmedString(value: unknown): string | undefined {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  return undefined;
}

function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => (typeof item === "string" ? item.trim() : ""))
      .filter((item) => item.length > 0);
  }
  if (typeof value === "string" && value.trim()) {
    return value
      .split(",")
      .map((item) => item.trim())
      .filter((item) => item.length > 0);
  }
  return [];
}

const VISIBILITY_MARKER_RE =
  /(?:^|\s)(?:\[(private|internal|public)\]|#(private|internal|public))(?=$|\s)/i;
const CATEGORY_MARKER_RE =
  /(?:^|\s)(?:\[(feature|bug|infra|docs|design|security|cli|api)\]|#cat:([a-z0-9-]+))(?=$|\s)/i;
const ISSUE_NUMBER_RE = /(?:^|\s)#(\d+)\b/;

function extractMarkers(rawText: string): {
  text: string;
  visibility?: Visibility;
  category?: string;
  issueNumber?: number;
} {
  let working = rawText;
  let visibility: Visibility | undefined;
  let category: string | undefined;
  let issueNumber: number | undefined;

  const visMatch = VISIBILITY_MARKER_RE.exec(working);
  if (visMatch) {
    visibility = (visMatch[1] ?? visMatch[2]).toLowerCase() as Visibility;
    working = working.replace(visMatch[0], " ");
  }

  const catMatch = CATEGORY_MARKER_RE.exec(working);
  if (catMatch) {
    category = (catMatch[1] ?? catMatch[2]).toLowerCase();
    working = working.replace(catMatch[0], " ");
  }

  const issueMatch = ISSUE_NUMBER_RE.exec(working);
  if (issueMatch) {
    issueNumber = Number.parseInt(issueMatch[1], 10);
  }

  if (visibility || category) {
    working = working.replace(/\s{2,}/g, " ").trim();
  }

  return { text: working, visibility, category, issueNumber };
}

function parseThemeFromFrontmatter(raw: unknown): ThemeConfig | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    if (typeof raw === "string" && isThemePresetId(raw.trim())) {
      return { preset: raw.trim() as ThemeConfig["preset"] };
    }
    return undefined;
  }
  const obj = raw as Record<string, unknown>;
  const preset = isThemePresetId(obj.preset) ? obj.preset : "workbench";
  const cfg: ThemeConfig = { preset };
  if (isValidHexColor(typeof obj.accent === "string" ? obj.accent : undefined)) {
    cfg.accent = (obj.accent as string).trim();
  }
  if (obj.defaultMode === "light" || obj.defaultMode === "dark") {
    cfg.defaultMode = obj.defaultMode;
  }
  if (obj.radius === "sharp" || obj.radius === "rounded") {
    cfg.radius = obj.radius;
  }
  return cfg;
}

function extractMetaFromFrontmatter(frontmatter: Record<string, unknown>): Partial<ProjectMeta> {
  const meta: Partial<ProjectMeta> = {};
  const title = asTrimmedString(frontmatter.title);
  const description = asTrimmedString(frontmatter.description);
  const repo = asTrimmedString(frontmatter.repo);
  const liveUrl = asTrimmedString(frontmatter.liveUrl ?? frontmatter.live_url);
  const siteUrl = asTrimmedString(frontmatter.siteUrl ?? frontmatter.site_url);
  const updatedAt = asTrimmedString(
    frontmatter.updatedAt ?? frontmatter.updated_at ?? frontmatter.date,
  );
  const status = asTrimmedString(frontmatter.status);
  const version = asTrimmedString(frontmatter.version);
  const visibilityRaw = asTrimmedString(frontmatter.visibility)?.toLowerCase();
  const theme = parseThemeFromFrontmatter(frontmatter.theme);
  const tags = asStringArray(frontmatter.tags);

  if (title) meta.title = title;
  if (description) meta.description = description;
  if (repo) meta.repo = repo;
  if (liveUrl) meta.liveUrl = liveUrl;
  if (siteUrl) meta.siteUrl = siteUrl;
  if (updatedAt) meta.updatedAt = updatedAt;
  if (status) meta.status = status;
  if (version) meta.version = version;
  if (
    visibilityRaw === "public" ||
    visibilityRaw === "private" ||
    visibilityRaw === "internal"
  ) {
    meta.visibility = visibilityRaw;
  }
  if (theme) meta.theme = theme;
  if (tags.length > 0) meta.tags = tags;

  return meta;
}

/**
 * Strips fenced code blocks while preserving original line numbers.
 */
function stripFencedBlocksWithLines(
  body: string,
  lineOffset: number,
): Array<{ text: string; line: number; inCode: boolean }> {
  const rawLines = body.split("\n");
  const result: Array<{ text: string; line: number; inCode: boolean }> = [];
  let activeFence: string | null = null;

  for (let i = 0; i < rawLines.length; i += 1) {
    const rawLine = rawLines[i];
    const lineNum = lineOffset + i + 1;
    const fenceMatch = FENCE_REGEX.exec(rawLine);

    if (activeFence !== null) {
      result.push({ text: rawLine, line: lineNum, inCode: true });
      if (fenceMatch && fenceMatch[1][0] === activeFence[0] && fenceMatch[1].length >= activeFence.length) {
        activeFence = null;
      }
      continue;
    }

    if (fenceMatch) {
      activeFence = fenceMatch[1];
      result.push({ text: rawLine, line: lineNum, inCode: true });
      continue;
    }

    result.push({ text: rawLine, line: lineNum, inCode: false });
  }

  return result;
}

/**
 * Removes inline Obsidian comments from non-code lines while preserving line mapping.
 */
function maskInlineComments(lines: Array<{ text: string; line: number; inCode: boolean }>): void {
  let inComment = false;
  for (const entry of lines) {
    if (entry.inCode) continue;
    let out = "";
    let idx = 0;
    while (idx < entry.text.length) {
      if (!inComment && entry.text.startsWith("%%", idx)) {
        inComment = true;
        idx += 2;
        continue;
      }
      if (inComment && entry.text.startsWith("%%", idx)) {
        inComment = false;
        idx += 2;
        continue;
      }
      if (!inComment) {
        out += entry.text[idx];
      }
      idx += 1;
    }
    entry.text = out.replace(/[ \t]+$/g, "");
  }
}

function inferPhaseStatus(heading: string, doneCount: number, totalCount: number): PhaseStatus {
  if (SHIPPED_STATUS_REGEX.test(heading)) {
    return "shipped";
  }
  if (ACTIVE_STATUS_REGEX.test(heading)) {
    return "active";
  }
  if (totalCount > 0 && doneCount === totalCount) {
    return "shipped";
  }
  if (doneCount > 0 && doneCount < totalCount) {
    return "active";
  }
  return "planned";
}

function parsePhaseHeading(rawHeading: string, fallbackIndex: number): {
  index: string;
  heading: string;
  title: string;
  id: string;
} {
  const cleanedHeading = cleanObsidianInline(rawHeading);
  const phaseMatch = PHASE_PREFIX_REGEX.exec(cleanedHeading);
  let index = padPhaseIndex(fallbackIndex);
  let titleCandidate = cleanedHeading;

  if (phaseMatch) {
    index = padPhaseIndex(Number.parseInt(phaseMatch[1], 10));
    titleCandidate = phaseMatch[2].trim();
  } else {
    const numMatch = NUMBERED_PHASE_REGEX.exec(cleanedHeading);
    if (numMatch) {
      index = padPhaseIndex(Number.parseInt(numMatch[1], 10));
      titleCandidate = numMatch[2].trim();
    }
  }

  const strippedTitle = titleCandidate.replace(TRAILING_STATUS_PAREN_REGEX, "").trim();
  const title = strippedTitle.length > 0 ? strippedTitle : titleCandidate;
  const slug = slugify(title) || `phase-${index}`;

  return {
    index,
    heading: cleanedHeading,
    title,
    id: `phase-${index}-${slug}`,
  };
}

function createUniquePhaseId(baseId: string, used: Set<string>): string {
  if (!used.has(baseId)) {
    used.add(baseId);
    return baseId;
  }
  let counter = 2;
  while (used.has(`${baseId}-${counter}`)) {
    counter += 1;
  }
  const unique = `${baseId}-${counter}`;
  used.add(unique);
  return unique;
}

function buildItem(
  id: string,
  rawText: string,
  done: boolean,
  line: number,
): RoadmapItem {
  const markers = extractMarkers(rawText);
  const { text: resolved, links } = resolveWikilinks(markers.text);
  const text = cleanObsidianInline(resolved);
  const commits = extractCommitShas(rawText);
  const item: RoadmapItem = { id, text, done, commits, links, line };
  if (markers.category) item.category = markers.category;
  if (markers.visibility) item.visibility = markers.visibility;
  if (markers.issueNumber !== undefined) item.issueNumber = markers.issueNumber;
  return item;
}

/**
 * Parses an Obsidian roadmap Markdown document into structured phases, items, and metadata.
 */
export function parseRoadmapMarkdown(markdown: string): ParsedRoadmap {
  const { frontmatter, body, lineOffset, warnings: fmWarnings } = parseFrontmatter(markdown);
  const warnings: ParseWarning[] = [...fmWarnings];
  const meta = extractMetaFromFrontmatter(frontmatter);

  const lines = stripFencedBlocksWithLines(body, lineOffset);
  maskInlineComments(lines);

  const phases: RoadmapPhase[] = [];
  const usedPhaseIds = new Set<string>();
  let currentPhase: RoadmapPhase | null = null;
  let currentSummaryDone = false;
  let phaseCounter = 0;

  const finalizePhase = (phase: RoadmapPhase): void => {
    const totalCount = phase.items.length;
    const doneCount = phase.items.filter((item) => item.done).length;
    phase.totalCount = totalCount;
    phase.doneCount = doneCount;
    phase.progressPercent = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;
    phase.status = inferPhaseStatus(phase.heading, doneCount, totalCount);
  };

  for (const entry of lines) {
    if (entry.inCode) continue;
    const trimmed = entry.text.trim();
    if (!trimmed) {
      if (currentPhase && currentPhase.summary) {
        currentSummaryDone = true;
      }
      continue;
    }

    const h2Match = H2_REGEX.exec(trimmed);
    if (h2Match) {
      if (currentPhase) {
        finalizePhase(currentPhase);
        phases.push(currentPhase);
      }
      phaseCounter += 1;
      const headingMarkers = extractMarkers(h2Match[1]);
      const parsed = parsePhaseHeading(headingMarkers.text, phaseCounter);
      currentPhase = {
        id: createUniquePhaseId(parsed.id, usedPhaseIds),
        index: parsed.index,
        heading: parsed.heading,
        title: parsed.title,
        status: "planned",
        items: [],
        doneCount: 0,
        totalCount: 0,
        progressPercent: 0,
      };
      if (headingMarkers.category) currentPhase.category = headingMarkers.category;
      if (headingMarkers.visibility) currentPhase.visibility = headingMarkers.visibility;
      currentSummaryDone = false;
      continue;
    }

    const checklistMatch = CHECKLIST_REGEX.exec(entry.text);
    if (checklistMatch) {
      if (!currentPhase) {
        warnings.push({
          source: "roadmap",
          line: entry.line,
          message: "Checklist item found before any phase heading (## ...).",
        });
        continue;
      }
      currentSummaryDone = true;
      const done = checklistMatch[1].toLowerCase() === "x";
      const itemId = `${currentPhase.id}-item-${currentPhase.items.length + 1}`;
      currentPhase.items.push(buildItem(itemId, checklistMatch[2], done, entry.line));
      continue;
    }

    if (!currentPhase) continue;

    if (HORIZONTAL_RULE_REGEX.test(trimmed) || trimmed.startsWith(">") || trimmed.startsWith("#")) {
      continue;
    }

    const milestoneMatch = MILESTONE_REGEX.exec(trimmed);
    if (milestoneMatch) {
      currentSummaryDone = true;
      const label = milestoneMatch[1] ? cleanObsidianInline(milestoneMatch[1]) : "";
      const detail = cleanObsidianInline(milestoneMatch[2]);
      currentPhase.milestone = label ? `${label}: ${detail}` : detail;
      continue;
    }

    if (!currentSummaryDone && !BULLET_REGEX.test(entry.text)) {
      const cleaned = cleanObsidianInline(trimmed);
      if (cleaned) {
        currentPhase.summary = currentPhase.summary ? `${currentPhase.summary} ${cleaned}` : cleaned;
      }
    }
  }

  if (currentPhase) {
    finalizePhase(currentPhase);
    phases.push(currentPhase);
  }

  if (phases.length === 0) {
    warnings.push({
      source: "roadmap",
      message: "No phase headings (## ...) found in roadmap markdown.",
    });
  }

  return { meta, phases, warnings };
}

function inferChangelogCategory(title: string): ChangelogCategory {
  const lowerTr = title.toLocaleLowerCase("tr-TR");
  const lower = title.toLowerCase();
  const hay = `${lowerTr} ${lower}`;

  if (/(tamamlanan|eklenen|\badded\b|\bnew\b|\bshipped\b|\bfeatures?\b)/.test(hay)) {
    return "added";
  }
  if (/(değişen|degisen|güncellenen|guncellenen|\bchanged\b|\bupdated\b|\bimproved\b|\brefactored\b)/.test(hay)) {
    return "changed";
  }
  if (/(düzeltme|duzeltme|\bhata\b|\bfixed\b|\bbugs?\b|\bfixes\b)/.test(hay)) {
    return "fixed";
  }
  if (/(karar|\bdecisions?\b|\barchitecture\b|mimari)/.test(hay)) {
    return "decisions";
  }
  return "notes";
}

function collectUniqueCommits(lists: string[][]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const list of lists) {
    for (const sha of list) {
      if (!seen.has(sha)) {
        seen.add(sha);
        out.push(sha);
      }
    }
  }
  return out;
}

/**
 * Parses an Obsidian changelog Markdown document into dated entries, categorized sections, and commits.
 */
export function parseChangelogMarkdown(markdown: string): ParsedChangelog {
  const { frontmatter, body, lineOffset, warnings: fmWarnings } = parseFrontmatter(markdown);
  const warnings: ParseWarning[] = [...fmWarnings];
  const meta = extractMetaFromFrontmatter(frontmatter);

  const lines = stripFencedBlocksWithLines(body, lineOffset);
  maskInlineComments(lines);

  const entries: ChangelogEntry[] = [];
  const usedEntryIds = new Set<string>();
  let currentEntry: ChangelogEntry | null = null;
  let currentSection: ChangelogSection | null = null;
  let summaryClosed = false;

  const finalizeEntry = (entry: ChangelogEntry): void => {
    const commitLists: string[][] = [];
    for (const section of entry.sections) {
      for (const item of section.items) {
        if (item.commits.length > 0) {
          commitLists.push(item.commits);
        }
      }
    }
    entry.commits = collectUniqueCommits(commitLists);
  };

  for (const lineObj of lines) {
    if (lineObj.inCode) continue;
    const trimmed = lineObj.text.trim();
    if (!trimmed) {
      if (currentEntry && currentEntry.summary && !currentSection) {
        summaryClosed = true;
      }
      continue;
    }

    if (HORIZONTAL_RULE_REGEX.test(trimmed)) {
      if (currentEntry) {
        finalizeEntry(currentEntry);
        entries.push(currentEntry);
        currentEntry = null;
        currentSection = null;
        summaryClosed = false;
      }
      continue;
    }

    const h2Match = H2_REGEX.exec(trimmed);
    if (h2Match) {
      if (currentEntry) {
        finalizeEntry(currentEntry);
        entries.push(currentEntry);
      }
      currentSection = null;
      summaryClosed = false;

      const headingText = cleanObsidianInline(h2Match[1]);
      const datedMatch = CHANGELOG_HEADING_REGEX.exec(headingText);
      if (!datedMatch) {
        currentEntry = null;
        warnings.push({
          source: "changelog",
          line: lineObj.line,
          message: `Skipped changelog heading without YYYY-MM-DD date prefix: "${headingText}".`,
        });
        continue;
      }

      const date = datedMatch[1];
      const rawEntryTitle = datedMatch[2] ? cleanObsidianInline(datedMatch[2]) : date;
      const entryMarkers = extractMarkers(rawEntryTitle);
      const title = entryMarkers.text || date;
      const version = extractSemverFromText(title);
      const baseId = `${date}-${slugify(title) || "entry"}`;
      let id = baseId;
      let suffix = 2;
      while (usedEntryIds.has(id)) {
        id = `${baseId}-${suffix}`;
        suffix += 1;
      }
      usedEntryIds.add(id);

      currentEntry = {
        id,
        date,
        title,
        sections: [],
        commits: [],
      };
      if (version) currentEntry.version = version;
      if (entryMarkers.visibility) currentEntry.visibility = entryMarkers.visibility;
      continue;
    }

    if (!currentEntry) continue;
    if (trimmed.startsWith(">")) continue;

    const h3Match = H3_REGEX.exec(trimmed);
    if (h3Match) {
      summaryClosed = true;
      const sectionTitle = cleanObsidianInline(h3Match[1]);
      currentSection = {
        title: sectionTitle,
        category: inferChangelogCategory(sectionTitle),
        items: [],
      };
      currentEntry.sections.push(currentSection);
      continue;
    }

    const checklistMatch = CHECKLIST_REGEX.exec(lineObj.text);
    const bulletMatch = !checklistMatch ? BULLET_REGEX.exec(lineObj.text) : null;

    if (checklistMatch || bulletMatch) {
      summaryClosed = true;
      if (!currentSection) {
        currentSection = {
          title: "Notes",
          category: "notes",
          items: [],
        };
        currentEntry.sections.push(currentSection);
      }
      const done = checklistMatch ? checklistMatch[1].toLowerCase() === "x" : true;
      const rawText = checklistMatch ? checklistMatch[2] : (bulletMatch as RegExpExecArray)[2];
      const itemId = `${currentEntry.id}-${currentSection.category}-${currentEntry.sections.length}-${currentSection.items.length + 1}`;
      currentSection.items.push(buildItem(itemId, rawText, done, lineObj.line));
      continue;
    }

    if (!currentSection && !summaryClosed && !trimmed.startsWith("#")) {
      const cleaned = cleanObsidianInline(trimmed);
      if (cleaned) {
        currentEntry.summary = currentEntry.summary ? `${currentEntry.summary} ${cleaned}` : cleaned;
      }
    }
  }

  if (currentEntry) {
    finalizeEntry(currentEntry);
    entries.push(currentEntry);
  }

  return { meta, entries, warnings };
}

function toDeterministicTimestamp(dateOrIso: string): string {
  const trimmed = dateOrIso.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return `${trimmed}T00:00:00Z`;
  }
  return trimmed;
}

function computeStats(phases: RoadmapPhase[], changelog: ChangelogEntry[]): RoadmapStats {
  const phaseCount = phases.length;
  const shippedPhases = phases.filter((p) => p.status === "shipped").length;
  const activePhases = phases.filter((p) => p.status === "active").length;
  const plannedPhases = phases.filter((p) => p.status === "planned").length;
  const totalTasks = phases.reduce((sum, p) => sum + p.totalCount, 0);
  const doneTasks = phases.reduce((sum, p) => sum + p.doneCount, 0);
  const openTasks = totalTasks - doneTasks;
  const progressPercent = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

  const commitLists: string[][] = [];
  const categories: Record<string, number> = {};
  for (const phase of phases) {
    if (phase.category) {
      categories[phase.category] = (categories[phase.category] ?? 0) + 1;
    }
    for (const item of phase.items) {
      if (item.commits.length > 0) commitLists.push(item.commits);
      if (item.category) {
        categories[item.category] = (categories[item.category] ?? 0) + 1;
      }
    }
  }
  for (const entry of changelog) {
    if (entry.commits.length > 0) commitLists.push(entry.commits);
  }

  const latestVersion = changelog.find((e) => e.version)?.version;

  const stats: RoadmapStats = {
    phaseCount,
    shippedPhases,
    activePhases,
    plannedPhases,
    totalTasks,
    doneTasks,
    openTasks,
    progressPercent,
    changelogEntries: changelog.length,
    commitCount: collectUniqueCommits(commitLists).length,
  };
  if (Object.keys(categories).length > 0) stats.categories = categories;
  if (latestVersion) stats.latestVersion = latestVersion;
  return stats;
}

/**
 * Compiles roadmap and optional changelog Markdown into a deterministic RoadPress v1 document.
 */
export function compileRoadpress(input: CompileInput): CompiledRoadmapDocument {
  const parsedRoadmap = parseRoadmapMarkdown(input.roadmapMarkdown);
  const parsedChangelog = input.changelogMarkdown
    ? parseChangelogMarkdown(input.changelogMarkdown)
    : { meta: {}, entries: [], warnings: [] };

  const mergedTags =
    input.meta?.tags && input.meta.tags.length > 0
      ? [...input.meta.tags]
      : parsedRoadmap.meta.tags && parsedRoadmap.meta.tags.length > 0
        ? [...parsedRoadmap.meta.tags]
        : parsedChangelog.meta.tags
          ? [...parsedChangelog.meta.tags]
          : [];

  const title =
    input.meta?.title ??
    parsedRoadmap.meta.title ??
    parsedChangelog.meta.title ??
    "Untitled Roadmap";

  const meta: ProjectMeta = {
    title,
    tags: mergedTags,
  };

  const description =
    input.meta?.description ??
    parsedRoadmap.meta.description ??
    parsedChangelog.meta.description;
  const repo = input.meta?.repo ?? parsedRoadmap.meta.repo ?? parsedChangelog.meta.repo;
  const liveUrl =
    input.meta?.liveUrl ?? parsedRoadmap.meta.liveUrl ?? parsedChangelog.meta.liveUrl;
  const siteUrl =
    input.meta?.siteUrl ?? parsedRoadmap.meta.siteUrl ?? parsedChangelog.meta.siteUrl;
  const latestChangelogDate = parsedChangelog.entries[0]?.date;
  const updatedAt =
    input.meta?.updatedAt ??
    parsedRoadmap.meta.updatedAt ??
    latestChangelogDate ??
    parsedChangelog.meta.updatedAt;
  const status = input.meta?.status ?? parsedRoadmap.meta.status ?? parsedChangelog.meta.status;
  const version =
    input.meta?.version ??
    parsedRoadmap.meta.version ??
    parsedChangelog.meta.version ??
    parsedChangelog.entries.find((e) => e.version)?.version;
  const visibility =
    input.meta?.visibility ??
    parsedRoadmap.meta.visibility ??
    parsedChangelog.meta.visibility;
  const mergedTheme: ThemeConfig | undefined = input.theme
    ? {
        preset:
          input.theme.preset ??
          input.meta?.theme?.preset ??
          parsedRoadmap.meta.theme?.preset ??
          "workbench",
        ...parsedRoadmap.meta.theme,
        ...input.meta?.theme,
        ...input.theme,
      }
    : input.meta?.theme ?? parsedRoadmap.meta.theme ?? parsedChangelog.meta.theme;

  if (description) meta.description = description;
  if (repo) meta.repo = repo;
  if (liveUrl) meta.liveUrl = liveUrl;
  if (siteUrl) meta.siteUrl = siteUrl;
  if (updatedAt) meta.updatedAt = updatedAt;
  if (status) meta.status = status;
  if (version) meta.version = version;
  if (visibility) meta.visibility = visibility;
  if (mergedTheme) meta.theme = mergedTheme;

  const generatedAtSource =
    input.generatedAt ??
    latestChangelogDate ??
    parsedRoadmap.meta.updatedAt ??
    parsedChangelog.meta.updatedAt ??
    DEFAULT_GENERATED_AT;

  const generatedAt = toDeterministicTimestamp(generatedAtSource);
  const stats = computeStats(parsedRoadmap.phases, parsedChangelog.entries);
  const warnings: ParseWarning[] = [...parsedRoadmap.warnings, ...parsedChangelog.warnings];

  const doc: CompiledRoadmapDocument = {
    schema: "roadpress/v1",
    generatedAt,
    meta,
    stats,
    phases: parsedRoadmap.phases,
    changelog: parsedChangelog.entries,
    warnings,
  };

  return filterDocumentByAudience(doc, input.audience ?? "public");
}
