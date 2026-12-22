import { parseFrontmatter } from "./markdown";
import { isValidSemver } from "./semver";

export type ValidationSeverity = "error" | "warning";

export interface ValidationIssue {
  severity: ValidationSeverity;
  code: string;
  source: "roadmap" | "changelog" | "frontmatter";
  line?: number;
  message: string;
}

export interface ValidationReport {
  valid: boolean;
  errorCount: number;
  warningCount: number;
  issues: ValidationIssue[];
}

const FENCE_RE = /^\s*(`{3,}|~{3,})/;
const H2_RE = /^##\s+(.+)$/;
const CHECKLIST_RE = /^\s*[-*+]\s+\[([ xX])\]\s+(.+)$/;
const DATE_PREFIX_RE = /^(\d{4}-\d{2}-\d{2})\b/;
const VERSION_TOKEN_RE = /\bv(\d+\.\d+(?:\.\d+)?(?:-[0-9A-Za-z.-]+)?)\b/;

function isValidCalendarDate(dateStr: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!m) return false;
  const year = Number.parseInt(m[1], 10);
  const month = Number.parseInt(m[2], 10);
  const day = Number.parseInt(m[3], 10);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

function scanSyntaxIssues(
  markdown: string,
  source: "roadmap" | "changelog",
  issues: ValidationIssue[],
): { body: string; lineOffset: number; frontmatter: Record<string, unknown> } {
  const parsedFm = parseFrontmatter(markdown);
  for (const w of parsedFm.warnings) {
    issues.push({
      severity: "error",
      code: "invalid-frontmatter",
      source: "frontmatter",
      line: w.line,
      message: w.message,
    });
  }

  const versionField = parsedFm.frontmatter.version;
  if (typeof versionField === "string" && versionField.trim()) {
    if (!isValidSemver(versionField)) {
      issues.push({
        severity: "error",
        code: "invalid-semver",
        source: "frontmatter",
        message: `Frontmatter version "${versionField}" is not valid SemVer (expected X.Y.Z or vX.Y.Z).`,
      });
    }
  }

  const rawLines = parsedFm.body.split("\n");
  let activeFence: { marker: string; line: number } | null = null;
  let openCommentLine: number | null = null;

  for (let i = 0; i < rawLines.length; i += 1) {
    const lineText = rawLines[i];
    const lineNo = parsedFm.lineOffset + i + 1;
    const fenceMatch = FENCE_RE.exec(lineText);

    if (activeFence) {
      if (
        fenceMatch &&
        fenceMatch[1][0] === activeFence.marker[0] &&
        fenceMatch[1].length >= activeFence.marker.length
      ) {
        activeFence = null;
      }
      continue;
    }

    if (fenceMatch) {
      activeFence = { marker: fenceMatch[1], line: lineNo };
      continue;
    }

    // Track unclosed %% comments
    let idx = 0;
    while (idx < lineText.length - 1) {
      if (lineText[idx] === "%" && lineText[idx + 1] === "%") {
        openCommentLine = openCommentLine === null ? lineNo : null;
        idx += 2;
        continue;
      }
      idx += 1;
    }

    // Check unclosed [[ wikilinks on the same line (ignoring inline code)
    const withoutCode = lineText.replace(/`[^`]*`/g, "");
    const opens = (withoutCode.match(/\[\[/g) ?? []).length;
    const closes = (withoutCode.match(/\]\]/g) ?? []).length;
    if (opens > closes) {
      issues.push({
        severity: "warning",
        code: "unclosed-wikilink",
        source,
        line: lineNo,
        message: "Unclosed Obsidian wikilink '[[' detected.",
      });
    }
  }

  if (activeFence) {
    issues.push({
      severity: "error",
      code: "unclosed-code-fence",
      source,
      line: activeFence.line,
      message: `Unclosed fenced code block opened with "${activeFence.marker}".`,
    });
  }

  if (openCommentLine !== null) {
    issues.push({
      severity: "warning",
      code: "unclosed-comment",
      source,
      line: openCommentLine,
      message: "Unclosed Obsidian comment '%%' detected.",
    });
  }

  return {
    body: parsedFm.body,
    lineOffset: parsedFm.lineOffset,
    frontmatter: parsedFm.frontmatter,
  };
}

export function validateRoadpressMarkdown(
  roadmapMarkdown: string,
  changelogMarkdown?: string,
): ValidationReport {
  const issues: ValidationIssue[] = [];

  if (!roadmapMarkdown.trim()) {
    issues.push({
      severity: "error",
      code: "empty-roadmap",
      source: "roadmap",
      message: "Roadmap Markdown document is empty.",
    });
  } else {
    const { body, lineOffset } = scanSyntaxIssues(
      roadmapMarkdown,
      "roadmap",
      issues,
    );
    const lines = body.split("\n");
    let inFence: string | null = null;
    let currentPhaseTitle: string | null = null;
    let currentPhaseLine = 0;
    let currentPhaseTaskCount = 0;
    let phaseCount = 0;
    const seenTitles = new Map<string, number>();

    const flushPhase = (): void => {
      if (currentPhaseTitle !== null && currentPhaseTaskCount === 0) {
        issues.push({
          severity: "warning",
          code: "empty-phase",
          source: "roadmap",
          line: currentPhaseLine,
          message: `Phase "${currentPhaseTitle}" contains no checklist tasks.`,
        });
      }
    };

    for (let i = 0; i < lines.length; i += 1) {
      const lineText = lines[i];
      const lineNo = lineOffset + i + 1;
      const fenceMatch = FENCE_RE.exec(lineText);
      if (inFence) {
        if (
          fenceMatch &&
          fenceMatch[1][0] === inFence[0] &&
          fenceMatch[1].length >= inFence.length
        ) {
          inFence = null;
        }
        continue;
      }
      if (fenceMatch) {
        inFence = fenceMatch[1];
        continue;
      }

      const trimmed = lineText.trim();
      const h2Match = H2_RE.exec(trimmed);
      if (h2Match) {
        flushPhase();
        phaseCount += 1;
        currentPhaseTitle = h2Match[1].trim();
        currentPhaseLine = lineNo;
        currentPhaseTaskCount = 0;

        const key = currentPhaseTitle.toLowerCase();
        if (seenTitles.has(key)) {
          issues.push({
            severity: "warning",
            code: "duplicate-phase",
            source: "roadmap",
            line: lineNo,
            message: `Duplicate phase heading "${currentPhaseTitle}" (first seen on line ${seenTitles.get(key)}).`,
          });
        } else {
          seenTitles.set(key, lineNo);
        }
        continue;
      }

      if (CHECKLIST_RE.test(lineText)) {
        if (currentPhaseTitle === null) {
          issues.push({
            severity: "warning",
            code: "orphan-task",
            source: "roadmap",
            line: lineNo,
            message: "Checklist item found before any phase heading (## ...).",
          });
        } else {
          currentPhaseTaskCount += 1;
        }
      }
    }
    flushPhase();

    if (phaseCount === 0) {
      issues.push({
        severity: "error",
        code: "no-phases",
        source: "roadmap",
        message: "No phase headings (## ...) found in roadmap Markdown.",
      });
    }
  }

  if (changelogMarkdown && changelogMarkdown.trim()) {
    const { body, lineOffset } = scanSyntaxIssues(
      changelogMarkdown,
      "changelog",
      issues,
    );
    const lines = body.split("\n");
    let inFence: string | null = null;
    let prevDate: string | null = null;

    for (let i = 0; i < lines.length; i += 1) {
      const lineText = lines[i];
      const lineNo = lineOffset + i + 1;
      const fenceMatch = FENCE_RE.exec(lineText);
      if (inFence) {
        if (
          fenceMatch &&
          fenceMatch[1][0] === inFence[0] &&
          fenceMatch[1].length >= inFence.length
        ) {
          inFence = null;
        }
        continue;
      }
      if (fenceMatch) {
        inFence = fenceMatch[1];
        continue;
      }

      const h2Match = H2_RE.exec(lineText.trim());
      if (!h2Match) continue;
      const heading = h2Match[1].trim();
      const dateMatch = DATE_PREFIX_RE.exec(heading);
      if (!dateMatch) {
        issues.push({
          severity: "warning",
          code: "changelog-missing-date",
          source: "changelog",
          line: lineNo,
          message: `Changelog heading "${heading}" is missing a YYYY-MM-DD date prefix.`,
        });
        continue;
      }

      const dateStr = dateMatch[1];
      if (!isValidCalendarDate(dateStr)) {
        issues.push({
          severity: "error",
          code: "invalid-date",
          source: "changelog",
          line: lineNo,
          message: `Changelog heading contains invalid calendar date "${dateStr}".`,
        });
      } else if (prevDate && dateStr > prevDate) {
        issues.push({
          severity: "warning",
          code: "changelog-order",
          source: "changelog",
          line: lineNo,
          message: `Changelog entry "${dateStr}" appears after older date "${prevDate}" (expected newest-first).`,
        });
      }
      prevDate = dateStr;

      const verMatch = VERSION_TOKEN_RE.exec(heading);
      if (verMatch && !isValidSemver(verMatch[1])) {
        issues.push({
          severity: "warning",
          code: "invalid-semver",
          source: "changelog",
          line: lineNo,
          message: `Version token "v${verMatch[1]}" is not valid SemVer (expected vX.Y.Z).`,
        });
      }
    }
  }

  const errorCount = issues.filter((i) => i.severity === "error").length;
  const warningCount = issues.filter((i) => i.severity === "warning").length;
  return {
    valid: errorCount === 0,
    errorCount,
    warningCount,
    issues,
  };
}
