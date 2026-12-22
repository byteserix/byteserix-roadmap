"use client";

import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileCode2,
  FileText,
  GitBranch,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  BYTESERIX_VAULT_CHANGELOG_MD,
  BYTESERIX_VAULT_META,
  BYTESERIX_VAULT_ROADMAP_MD,
} from "@/data/byteserix-vault-source";
import { ChangelogTimeline } from "@/components/roadmap/ChangelogTimeline";
import { RoadmapBoard } from "@/components/roadmap/RoadmapBoard";
import {
  ActionButton,
  CopyButton,
  DownloadButton,
  MonoBadge,
  NoticeBanner,
  Pane,
  PaneHeader,
  SegmentedControl,
  StatPill,
  type BadgeTone,
} from "@/components/ui/Primitives";
import {
  generateChangelogFromCommits,
  generateChangelogFromRoadmap,
  suggestBumpFromCommitRecords,
  type CommitRecord,
} from "@/lib/roadpress/changelog-gen";
import { exportAllBundles } from "@/lib/roadpress/exporters";
import {
  fetchGitHubIssues,
  fetchGitHubReleases,
  formatGitHubReleasePayload,
  issuesToRoadmapMarkdown,
  releasesToChangelogMarkdown,
} from "@/lib/roadpress/github";
import { compileRoadpress } from "@/lib/roadpress/parser";
import { STUDIO_PRESETS, type StudioPreset } from "@/lib/roadpress/presets";
import { bumpSemver, type SemverBumpKind } from "@/lib/roadpress/semver";
import { THEME_PRESETS } from "@/lib/roadpress/theme";
import type { Audience, ThemeConfig, ThemePresetId } from "@/lib/roadpress/types";
import { validateRoadpressMarkdown } from "@/lib/roadpress/validator";

type SourceTab = "roadmap" | "changelog";
type OutputPaneTab = "preview" | "export";
type ExportFormat = "html" | "json" | "rss" | "atom" | "markdown";
type HtmlViewMode = "code" | "rendered";
type ToolTab = "github" | "changelog" | "release";

interface MetaFormState {
  title: string;
  description: string;
  repo: string;
  liveUrl: string;
  siteUrl: string;
  version: string;
}

const SAMPLE_COMMITS = `a1b2c3d feat(parser): add inline category tags and private item filtering
e4f5a6b feat(feeds): emit Atom 1.0 XML feed alongside RSS 2.0
c7d8e9f fix(validator): catch unclosed fenced code blocks and invalid dates
112233a docs: document JSON API endpoints and GitHub Actions release flow`;

interface UploadNotice {
  tone: BadgeTone;
  message: string;
}

const UTF8_ENCODER = new TextEncoder();

const DEFAULT_PRESET: StudioPreset = {
  id: "byteserix-vault",
  label: "ByteSerix Live Vault",
  description:
    "Live roadmap and build-in-public changelog loaded from the ByteSerix Obsidian vault.",
  meta: BYTESERIX_VAULT_META,
  roadmapMarkdown: BYTESERIX_VAULT_ROADMAP_MD,
  changelogMarkdown: BYTESERIX_VAULT_CHANGELOG_MD,
};

const ALL_PRESETS: ReadonlyArray<StudioPreset> = [
  DEFAULT_PRESET,
  ...STUDIO_PRESETS,
];

const EXPORT_META: Record<
  ExportFormat,
  { label: string; filename: string; mimeType: string }
> = {
  html: {
    label: "HTML",
    filename: "index.html",
    mimeType: "text/html;charset=utf-8",
  },
  json: {
    label: "JSON",
    filename: "roadmap.json",
    mimeType: "application/json;charset=utf-8",
  },
  rss: {
    label: "RSS",
    filename: "feed.xml",
    mimeType: "application/rss+xml;charset=utf-8",
  },
  atom: {
    label: "Atom",
    filename: "atom.xml",
    mimeType: "application/atom+xml;charset=utf-8",
  },
  markdown: {
    label: "Release MD",
    filename: "RELEASE.md",
    mimeType: "text/markdown;charset=utf-8",
  },
};

function presetToMetaState(preset: StudioPreset): MetaFormState {
  return {
    title: preset.meta.title ?? "",
    description: preset.meta.description ?? "",
    repo: preset.meta.repo ?? "",
    liveUrl: preset.meta.liveUrl ?? "",
    siteUrl: preset.meta.siteUrl ?? "",
    version: preset.meta.version ?? "1.0.0",
  };
}

function utf8ByteLength(text: string): number {
  return UTF8_ENCODER.encode(text).byteLength;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function countLines(text: string): number {
  if (text.length === 0) return 0;
  return text.split("\n").length;
}

function normalizeRepoSlug(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw
    .trim()
    .replace(/^https?:\/\/github\.com\//i, "")
    .replace(/\.git$/i, "")
    .replace(/^\/+|\/+$/g, "");
  return /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(cleaned) ? cleaned : undefined;
}

function isSupportedMarkdownFile(file: File): boolean {
  const lowerName = file.name.toLowerCase();
  if (
    lowerName.endsWith(".md") ||
    lowerName.endsWith(".markdown") ||
    lowerName.endsWith(".txt")
  ) {
    return true;
  }
  return file.type === "text/markdown" || file.type === "text/plain";
}

function detectUploadTarget(
  filename: string,
  content: string,
  fallback: SourceTab,
): SourceTab {
  const lower = filename.toLowerCase();
  if (/(changelog|geli[sş]me|release|notes|journal)/.test(lower)) {
    return "changelog";
  }
  if (/(roadmap|yol[-_ ]?harita)/.test(lower)) {
    return "roadmap";
  }

  const hasDatedHeadings = /^##\s+\d{4}-\d{2}-\d{2}\b/m.test(content);
  const hasPhaseOrChecklist =
    /^##\s+(?:faz|phase|\d+[.)])\s+/im.test(content) ||
    /^[-*+]\s+\[[ xX]\]\s+/m.test(content);

  if (hasDatedHeadings && !hasPhaseOrChecklist) {
    return "changelog";
  }
  if (hasPhaseOrChecklist && !hasDatedHeadings) {
    return "roadmap";
  }
  return fallback;
}

function formatTabLabel(tab: SourceTab): string {
  return tab === "roadmap" ? "Roadmap (.md)" : "Changelog (.md)";
}

export function RoadmapStudio() {
  const [activePresetId, setActivePresetId] = useState<string | null>(
    DEFAULT_PRESET.id,
  );
  const [metaForm, setMetaForm] = useState<MetaFormState>(() =>
    presetToMetaState(DEFAULT_PRESET),
  );
  const [roadmapMd, setRoadmapMd] = useState<string>(
    DEFAULT_PRESET.roadmapMarkdown,
  );
  const [changelogMd, setChangelogMd] = useState<string>(
    DEFAULT_PRESET.changelogMarkdown,
  );

  const [sourceTab, setSourceTab] = useState<SourceTab>("roadmap");
  const [outputTab, setOutputTab] = useState<OutputPaneTab>("preview");
  const [exportFormat, setExportFormat] = useState<ExportFormat>("html");
  const [htmlViewMode, setHtmlViewMode] = useState<HtmlViewMode>("code");

  const [audience, setAudience] = useState<Audience>("public");
  const [themeConfig, setThemeConfig] = useState<ThemeConfig>({
    preset: "workbench",
    radius: "sharp",
    defaultMode: "light",
  });
  const [showValidation, setShowValidation] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [toolTab, setToolTab] = useState<ToolTab>("github");
  const [ghRepoInput, setGhRepoInput] = useState("byteserix/byteserix-roadmap");
  const [ghBusy, setGhBusy] = useState(false);
  const [commitsInput, setCommitsInput] = useState(SAMPLE_COMMITS);
  const [bumpKind, setBumpKind] = useState<SemverBumpKind>("minor");

  const [isDragging, setIsDragging] = useState(false);
  const [notice, setNotice] = useState<UploadNotice | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragDepthRef = useRef(0);

  const compileMeta = useMemo(
    () => ({
      title: metaForm.title.trim() || undefined,
      description: metaForm.description.trim() || undefined,
      repo: metaForm.repo.trim() || undefined,
      liveUrl: metaForm.liveUrl.trim() || undefined,
      siteUrl: metaForm.siteUrl.trim() || undefined,
      version: metaForm.version.trim() || undefined,
    }),
    [metaForm],
  );

  const validation = useMemo(
    () => validateRoadpressMarkdown(roadmapMd, changelogMd),
    [roadmapMd, changelogMd],
  );

  const doc = useMemo(
    () =>
      compileRoadpress({
        roadmapMarkdown: roadmapMd,
        changelogMarkdown: changelogMd,
        meta: compileMeta,
        audience,
        theme: themeConfig,
      }),
    [roadmapMd, changelogMd, compileMeta, audience, themeConfig],
  );

  const bundle = useMemo(
    () => exportAllBundles(doc, { theme: themeConfig }),
    [doc, themeConfig],
  );

  const releasePayload = useMemo(
    () => formatGitHubReleasePayload(doc, { bump: bumpKind }),
    [doc, bumpKind],
  );

  const previewRepo = useMemo(
    () => normalizeRepoSlug(doc.meta.repo),
    [doc.meta.repo],
  );

  const activeSource = sourceTab === "roadmap" ? roadmapMd : changelogMd;
  const activeSourceLines = useMemo(
    () => countLines(activeSource),
    [activeSource],
  );
  const activeSourceBytes = useMemo(
    () => utf8ByteLength(activeSource),
    [activeSource],
  );

  const activeExportMeta = EXPORT_META[exportFormat];
  const activeExportContent = bundle[exportFormat];
  const activeExportBytes = useMemo(
    () => utf8ByteLength(activeExportContent),
    [activeExportContent],
  );

  const roadmapWarningCount = useMemo(
    () => doc.warnings.filter((w) => w.source !== "changelog").length,
    [doc.warnings],
  );
  const changelogWarningCount = useMemo(
    () => doc.warnings.filter((w) => w.source === "changelog").length,
    [doc.warnings],
  );

  const handleLoadPreset = useCallback((preset: StudioPreset) => {
    setActivePresetId(preset.id);
    setMetaForm(presetToMetaState(preset));
    setRoadmapMd(preset.roadmapMarkdown);
    setChangelogMd(preset.changelogMarkdown);
    setNotice({
      tone: "info",
      message: `Loaded preset "${preset.label}".`,
    });
  }, []);

  const handleMetaChange = useCallback(
    (field: keyof MetaFormState, value: string) => {
      setActivePresetId(null);
      setMetaForm((prev) => ({ ...prev, [field]: value }));
    },
    [],
  );

  const handleSourceChange = useCallback(
    (value: string) => {
      setActivePresetId(null);
      if (sourceTab === "roadmap") {
        setRoadmapMd(value);
      } else {
        setChangelogMd(value);
      }
    },
    [sourceTab],
  );

  const handleClearActive = useCallback(() => {
    setActivePresetId(null);
    if (sourceTab === "roadmap") {
      setRoadmapMd("");
    } else {
      setChangelogMd("");
    }
    setNotice({
      tone: "neutral",
      message: `Cleared ${formatTabLabel(sourceTab)} buffer.`,
    });
  }, [sourceTab]);

  const ingestFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;

      const loaded: string[] = [];
      const skipped: string[] = [];
      let lastTarget: SourceTab | null = null;

      for (const file of files) {
        if (!isSupportedMarkdownFile(file)) {
          skipped.push(file.name);
          continue;
        }
        try {
          const text = await file.text();
          const target = detectUploadTarget(file.name, text, sourceTab);
          if (target === "roadmap") {
            setRoadmapMd(text);
          } else {
            setChangelogMd(text);
          }
          setActivePresetId(null);
          lastTarget = target;
          loaded.push(`${file.name} -> ${formatTabLabel(target)}`);
        } catch {
          skipped.push(file.name);
        }
      }

      if (lastTarget && loaded.length === 1) {
        setSourceTab(lastTarget);
      }

      if (loaded.length > 0 && skipped.length === 0) {
        setNotice({
          tone: "ok",
          message: `Loaded ${loaded.join(", ")}.`,
        });
      } else if (loaded.length > 0 && skipped.length > 0) {
        setNotice({
          tone: "warn",
          message: `Loaded ${loaded.join(", ")}. Skipped non-Markdown: ${skipped.join(", ")}.`,
        });
      } else if (skipped.length > 0) {
        setNotice({
          tone: "err",
          message: `Unsupported file type. Drop or select .md or .markdown files (${skipped.join(", ")}).`,
        });
      }
    },
    [sourceTab],
  );

  const handleFileInputChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files.length > 0) {
        void ingestFiles(e.target.files);
      }
      e.target.value = "";
    },
    [ingestFiles],
  );

  const handleDragEnter = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    setIsDragging(true);
  }, []);

  const handleDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = "copy";
  }, []);

  const handleDragLeave = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  }, []);

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      dragDepthRef.current = 0;
      setIsDragging(false);
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        void ingestFiles(e.dataTransfer.files);
      }
    },
    [ingestFiles],
  );

  const handleOpenHtmlPreview = useCallback(() => {
    const htmlBlob = new Blob([bundle.html], {
      type: "text/html;charset=utf-8",
    });
    const url = URL.createObjectURL(htmlBlob);
    window.open(url, "_blank", "noopener,noreferrer");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }, [bundle.html]);

  const handleImportGitHub = useCallback(
    async (kind: "issues" | "releases") => {
      setGhBusy(true);
      try {
        if (kind === "issues") {
          const issues = await fetchGitHubIssues(ghRepoInput, { state: "all" });
          const md = issuesToRoadmapMarkdown(issues, {
            title: `${ghRepoInput} Roadmap`,
            repo: ghRepoInput,
          });
          setRoadmapMd(md);
          setMetaForm((prev) => ({ ...prev, repo: ghRepoInput }));
          setSourceTab("roadmap");
          setActivePresetId(null);
          setNotice({ tone: "ok", message: `Imported ${issues.length} GitHub issues from ${ghRepoInput}.` });
        } else {
          const releases = await fetchGitHubReleases(ghRepoInput);
          const md = releasesToChangelogMarkdown(releases, `${ghRepoInput} Releases`);
          setChangelogMd(md);
          setMetaForm((prev) => ({ ...prev, repo: ghRepoInput }));
          setSourceTab("changelog");
          setActivePresetId(null);
          setNotice({ tone: "ok", message: `Imported ${releases.length} GitHub releases from ${ghRepoInput}.` });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setNotice({ tone: "err", message: msg });
      } finally {
        setGhBusy(false);
      }
    },
    [ghRepoInput],
  );

  const handleGenerateFromCommits = useCallback(() => {
    const records: CommitRecord[] = commitsInput
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .map((line) => {
        const m = /^([0-9a-f]{7,40})\s+(.+)$/i.exec(line);
        return m ? { sha: m[1], subject: m[2] } : { sha: "", subject: line };
      });
    const suggested = suggestBumpFromCommitRecords(records);
    const nextVersion = bumpSemver(metaForm.version || "0.1.0", suggested);
    const generated = generateChangelogFromCommits(records, { version: nextVersion });
    setChangelogMd((prev) => (prev.trim() ? `${generated}\n${prev}` : generated));
    setMetaForm((prev) => ({ ...prev, version: nextVersion }));
    setSourceTab("changelog");
    setActivePresetId(null);
    setNotice({
      tone: "ok",
      message: `Generated changelog for v${nextVersion.replace(/^v/, "")} (${suggested} bump) and prepended to Changelog.`,
    });
  }, [commitsInput, metaForm.version]);

  const handleGenerateFromRoadmap = useCallback(() => {
    const nextVersion = bumpSemver(metaForm.version || "0.1.0", bumpKind);
    const generated = generateChangelogFromRoadmap(doc, { version: nextVersion });
    setChangelogMd((prev) => (prev.trim() ? `${generated}\n${prev}` : generated));
    setMetaForm((prev) => ({ ...prev, version: nextVersion }));
    setSourceTab("changelog");
    setActivePresetId(null);
    setNotice({
      tone: "ok",
      message: `Generated changelog from shipped roadmap tasks for v${nextVersion.replace(/^v/, "")}.`,
    });
  }, [bumpKind, doc, metaForm.version]);

  const activeWarningCount =
    sourceTab === "roadmap" ? roadmapWarningCount : changelogWarningCount;

  return (
    <div className="min-h-full">
      {/* Studio header band */}
      <div className="border-b border-border bg-surface">
        <div className="bg-bench-grid">
          <div className="mx-auto max-w-[1440px] border-x border-border bg-surface px-4 py-5 sm:px-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-accent">
                    RoadPress Studio
                  </span>
                  <span className="text-border-strong">/</span>
                  <span className="font-mono text-[11px] uppercase tracking-[0.05em] text-ink-muted">
                    Browser Compiler Workbench
                  </span>
                </div>
                <h1 className="font-display text-2xl font-semibold tracking-[-0.02em] text-ink sm:text-3xl">
                  Markdown to Public Roadmap &amp; Changelog
                </h1>
                <p className="max-w-2xl text-sm text-ink-secondary">
                  Edit or drop Obsidian Markdown notes to compile standalone HTML,{" "}
                  <code className="rounded border border-border bg-surface-subtle px-1 py-0.5 font-mono text-xs text-ink">
                    roadpress/v1
                  </code>{" "}
                  JSON, RSS 2.0 XML, and GitHub Release notes directly in memory.
                </p>
              </div>

              {/* Header stats strip */}
              <div className="flex flex-wrap items-center gap-2">
                <StatPill label="Phases" value={doc.stats.phaseCount} />
                <StatPill
                  label="Tasks"
                  value={`${doc.stats.doneTasks}/${doc.stats.totalTasks}`}
                />
                <StatPill label="Entries" value={doc.stats.changelogEntries} />
                <button
                  type="button"
                  onClick={() => setShowValidation((v) => !v)}
                  className="cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <StatPill
                    label="Validate"
                    value={
                      validation.valid && validation.warningCount === 0
                        ? "PASS"
                        : `${validation.errorCount}E/${validation.warningCount}W`
                    }
                    tone={
                      !validation.valid
                        ? "err"
                        : validation.warningCount > 0
                          ? "warn"
                          : "ok"
                    }
                  />
                </button>
                {doc.stats.hiddenPrivateCount ? (
                  <StatPill
                    label="Hidden"
                    value={doc.stats.hiddenPrivateCount}
                    tone="warn"
                  />
                ) : null}
                <MonoBadge tone="ok" className="py-2 px-2.5">
                  LOCAL · 0 KB SENT
                </MonoBadge>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main workbench */}
      <div className="mx-auto max-w-[1440px] space-y-4 px-4 py-5 sm:px-6">
        {showValidation ? (
          <NoticeBanner
            tone={!validation.valid ? "err" : validation.warningCount > 0 ? "warn" : "ok"}
            title={
              validation.issues.length === 0
                ? "Markdown Validation: PASS (0 errors, 0 warnings)"
                : `Markdown Validation: ${validation.errorCount} error(s), ${validation.warningCount} warning(s)`
            }
            action={
              <button
                type="button"
                onClick={() => setShowValidation(false)}
                aria-label="Close validation panel"
                className="cursor-pointer rounded p-1 text-ink-muted hover:text-ink"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            }
          >
            {validation.issues.length === 0 ? (
              <p className="text-xs text-ink-secondary">
                Frontmatter, fenced code blocks, wikilinks, phases, SemVer tokens, and changelog dates are all valid.
              </p>
            ) : (
              <ul className="mt-1 space-y-1 font-mono text-[11px]">
                {validation.issues.map((issue, i) => (
                  <li key={`${issue.code}-${issue.line ?? i}-${i}`}>
                    <span className={issue.severity === "error" ? "font-semibold text-err" : "font-semibold text-warn"}>
                      [{issue.severity.toUpperCase()}]
                    </span>{" "}
                    [{issue.source}{issue.line ? `:${issue.line}` : ""}] ({issue.code}) {issue.message}
                  </li>
                ))}
              </ul>
            )}
          </NoticeBanner>
        ) : null}

        {/* Presets bar + Metadata bar */}
        <Pane className="divide-y divide-border overflow-hidden">
          <div className="flex flex-col gap-3 bg-surface-subtle px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
                Presets
              </span>
              {ALL_PRESETS.map((preset) => {
                const active = activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleLoadPreset(preset)}
                    aria-pressed={active}
                    title={preset.description}
                    className={[
                      "inline-flex h-7 cursor-pointer items-center rounded-md border px-2.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
                      active
                        ? "border-accent bg-accent-soft text-accent"
                        : "border-border bg-surface text-ink-secondary hover:border-border-strong hover:text-ink",
                    ].join(" ")}
                  >
                    {preset.label}
                  </button>
                );
              })}
              {activePresetId === null ? (
                <MonoBadge tone="neutral">Modified</MonoBadge>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <SegmentedControl<Audience>
                ariaLabel="Audience visibility"
                value={audience}
                onChange={setAudience}
                options={[
                  { value: "public", label: "Public" },
                  { value: "all", label: "Internal" },
                ]}
              />
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => setToolsOpen((v) => !v)}
              >
                <GitBranch className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>GitHub &amp; Release</span>
                {toolsOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </ActionButton>
            </div>
          </div>

          {toolsOpen ? (
            <div className="space-y-3 bg-bg p-4">
              <SegmentedControl<ToolTab>
                ariaLabel="GitHub and Changelog tools"
                value={toolTab}
                onChange={setToolTab}
                options={[
                  { value: "github", label: "Import GitHub" },
                  { value: "changelog", label: "Auto Changelog" },
                  { value: "release", label: "GitHub Release" },
                ]}
              />
              {toolTab === "github" ? (
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    value={ghRepoInput}
                    onChange={(e) => setGhRepoInput(e.target.value)}
                    placeholder="owner/repo (e.g. byteserix/byteserix-roadmap)"
                    className="h-8 flex-1 rounded-md border border-border bg-surface px-2.5 font-mono text-xs text-ink focus:border-border-strong focus:outline-none"
                  />
                  <div className="flex flex-wrap gap-2">
                    <ActionButton
                      variant="secondary"
                      size="sm"
                      disabled={ghBusy}
                      onClick={() => void handleImportGitHub("issues")}
                    >
                      {ghBusy ? "Loading..." : "Import Issues"}
                    </ActionButton>
                    <ActionButton
                      variant="secondary"
                      size="sm"
                      disabled={ghBusy}
                      onClick={() => void handleImportGitHub("releases")}
                    >
                      {ghBusy ? "Loading..." : "Import Releases"}
                    </ActionButton>
                  </div>
                </div>
              ) : toolTab === "changelog" ? (
                <div className="space-y-2">
                  <textarea
                    value={commitsInput}
                    onChange={(e) => setCommitsInput(e.target.value)}
                    rows={4}
                    spellCheck={false}
                    aria-label="Conventional commits input"
                    className="w-full resize-y rounded-md border border-border bg-surface p-2.5 font-mono text-xs text-ink focus:border-border-strong focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <SegmentedControl<SemverBumpKind>
                      ariaLabel="SemVer bump type"
                      value={bumpKind}
                      onChange={setBumpKind}
                      options={[
                        { value: "patch", label: "Patch" },
                        { value: "minor", label: "Minor" },
                        { value: "major", label: "Major" },
                      ]}
                    />
                    <ActionButton
                      variant="secondary"
                      size="sm"
                      onClick={handleGenerateFromCommits}
                    >
                      Generate from Commits
                    </ActionButton>
                    <ActionButton
                      variant="secondary"
                      size="sm"
                      onClick={handleGenerateFromRoadmap}
                    >
                      Generate from Done Tasks
                    </ActionButton>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <MonoBadge tone="accent">{releasePayload.tag_name}</MonoBadge>
                      <span className="font-mono text-xs text-ink">{releasePayload.name}</span>
                    </div>
                    <CopyButton
                      text={JSON.stringify(releasePayload, null, 2)}
                      label="Copy Payload JSON"
                      size="sm"
                    />
                  </div>
                  <pre className="max-h-40 overflow-auto rounded-md border border-border bg-surface p-3 font-mono text-[11px] text-ink">
                    <code>{releasePayload.body}</code>
                  </pre>
                </div>
              )}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-3 bg-surface p-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1">
              <label
                htmlFor="studio-meta-title"
                className="block font-mono text-[10px] font-medium uppercase tracking-[0.05em] text-ink-muted"
              >
                Project Title
              </label>
              <input
                id="studio-meta-title"
                type="text"
                value={metaForm.title}
                onChange={(e) => handleMetaChange("title", e.target.value)}
                placeholder="Overrides frontmatter title"
                className="h-8 w-full rounded-md border border-border bg-bg px-2.5 font-sans text-xs text-ink placeholder:text-ink-muted focus:border-border-strong focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="studio-meta-repo"
                className="block font-mono text-[10px] font-medium uppercase tracking-[0.05em] text-ink-muted"
              >
                GitHub Repo
              </label>
              <input
                id="studio-meta-repo"
                type="text"
                value={metaForm.repo}
                onChange={(e) => handleMetaChange("repo", e.target.value)}
                placeholder="owner/repo"
                spellCheck={false}
                className="h-8 w-full rounded-md border border-border bg-bg px-2.5 font-mono text-xs text-ink placeholder:text-ink-muted focus:border-border-strong focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="studio-meta-live"
                className="block font-mono text-[10px] font-medium uppercase tracking-[0.05em] text-ink-muted"
              >
                Live URL
              </label>
              <input
                id="studio-meta-live"
                type="url"
                value={metaForm.liveUrl}
                onChange={(e) => handleMetaChange("liveUrl", e.target.value)}
                placeholder="https://app.example.com"
                spellCheck={false}
                className="h-8 w-full rounded-md border border-border bg-bg px-2.5 font-mono text-xs text-ink placeholder:text-ink-muted focus:border-border-strong focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="studio-meta-site"
                className="block font-mono text-[10px] font-medium uppercase tracking-[0.05em] text-ink-muted"
              >
                Site URL
              </label>
              <input
                id="studio-meta-site"
                type="url"
                value={metaForm.siteUrl}
                onChange={(e) => handleMetaChange("siteUrl", e.target.value)}
                placeholder="https://example.com"
                spellCheck={false}
                className="h-8 w-full rounded-md border border-border bg-bg px-2.5 font-mono text-xs text-ink placeholder:text-ink-muted focus:border-border-strong focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="studio-meta-version"
                className="block font-mono text-[10px] font-medium uppercase tracking-[0.05em] text-ink-muted"
              >
                Version (SemVer)
              </label>
              <input
                id="studio-meta-version"
                type="text"
                value={metaForm.version}
                onChange={(e) => handleMetaChange("version", e.target.value)}
                placeholder="1.0.0"
                spellCheck={false}
                className="h-8 w-full rounded-md border border-border bg-bg px-2.5 font-mono text-xs text-ink placeholder:text-ink-muted focus:border-border-strong focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent"
              />
            </div>
          </div>
        </Pane>

        {/* Split-pane workbench */}
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
          {/* Left Pane: Markdown Source */}
          <Pane className="overflow-hidden">
            <PaneHeader
              title="Markdown Source"
              meta={`${activeSourceLines} lines · ${formatBytes(activeSourceBytes)}`}
              actions={
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".md,.markdown,text/markdown,text/plain"
                    multiple
                    onChange={handleFileInputChange}
                    className="sr-only"
                    aria-label="Upload Markdown file"
                  />
                  <ActionButton
                    variant="secondary"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Upload .md</span>
                  </ActionButton>
                  <CopyButton text={activeSource} label="Copy" />
                  <ActionButton
                    variant="ghost"
                    size="sm"
                    disabled={activeSource.length === 0}
                    onClick={handleClearActive}
                    title={`Clear ${formatTabLabel(sourceTab)}`}
                    aria-label={`Clear ${formatTabLabel(sourceTab)}`}
                  >
                    <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Clear</span>
                  </ActionButton>
                </>
              }
            />

            {/* Source tab bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-4 py-2.5">
              <SegmentedControl<SourceTab>
                ariaLabel="Markdown source buffer"
                value={sourceTab}
                onChange={setSourceTab}
                options={[
                  {
                    value: "roadmap",
                    label: "Roadmap (.md)",
                    count: doc.stats.phaseCount,
                  },
                  {
                    value: "changelog",
                    label: "Changelog (.md)",
                    count: doc.stats.changelogEntries,
                  },
                ]}
              />

              <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.05em] text-ink-muted">
                <FileText className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Drop .md files to load</span>
              </div>
            </div>

            {/* Editor area with drag-and-drop overlay */}
            <div
              className="relative"
              onDragEnter={handleDragEnter}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              <textarea
                value={activeSource}
                onChange={(e) => handleSourceChange(e.target.value)}
                spellCheck={false}
                aria-label={formatTabLabel(sourceTab)}
                placeholder={
                  sourceTab === "roadmap"
                    ? "## Phase 1 — Core (Shipped)\n\n- [x] Initial scaffold (`a1b2c3d`)\n- [ ] Public launch"
                    : "## 2026-12-21 — v1.0 Release\n\n### Added\n- Initial release notes (`a1b2c3d`)"
                }
                className="block h-[640px] w-full resize-y border-0 bg-bg p-4 font-mono text-xs leading-relaxed text-ink placeholder:text-ink-muted focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
              />

              {isDragging ? (
                <div className="pointer-events-none absolute inset-2 flex flex-col items-center justify-center gap-2 rounded-md border border-dashed border-accent bg-accent-soft text-center">
                  <Upload
                    className="h-6 w-6 text-accent"
                    aria-hidden="true"
                  />
                  <div className="font-mono text-xs font-semibold uppercase tracking-[0.06em] text-accent">
                    Drop Markdown (.md) File
                  </div>
                  <p className="max-w-xs text-xs text-ink-secondary">
                    Filenames and dated headings are auto-detected for Roadmap
                    or Changelog; otherwise loaded into {formatTabLabel(sourceTab)}.
                  </p>
                </div>
              ) : null}
            </div>

            {/* Upload notice & parser warnings */}
            {notice || doc.warnings.length > 0 ? (
              <div className="space-y-2 border-t border-border bg-surface-subtle p-3">
                {notice ? (
                  <NoticeBanner
                    tone={notice.tone}
                    action={
                      <button
                        type="button"
                        onClick={() => setNotice(null)}
                        aria-label="Dismiss status notice"
                        className="cursor-pointer rounded p-1 text-ink-muted transition-colors hover:text-ink"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    }
                  >
                    {notice.message}
                  </NoticeBanner>
                ) : null}

                {doc.warnings.length > 0 ? (
                  <NoticeBanner
                    tone="warn"
                    title={`${doc.warnings.length} Parse ${doc.warnings.length === 1 ? "Warning" : "Warnings"}${activeWarningCount > 0 ? ` (${activeWarningCount} in active tab)` : ""}`}
                  >
                    <ul className="mt-1 max-h-32 space-y-1 overflow-y-auto pr-1 font-mono text-[11px]">
                      {doc.warnings.map((warning, idx) => (
                        <li
                          key={`${warning.source}-${warning.line ?? "x"}-${idx}`}
                          className="flex flex-wrap items-baseline gap-1.5"
                        >
                          <span className="font-semibold uppercase text-warn">
                            [{warning.source}
                            {typeof warning.line === "number"
                              ? `:${warning.line}`
                              : ""}
                            ]
                          </span>
                          <span className="font-sans text-xs text-ink-secondary">
                            {warning.message}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </NoticeBanner>
                ) : null}
              </div>
            ) : null}
          </Pane>

          {/* Right Pane: Preview & Export Workbench */}
          <Pane className="overflow-hidden">
            <PaneHeader
              title="Output Workbench"
              meta={
                outputTab === "preview"
                  ? `${doc.stats.progressPercent}% complete · ${doc.stats.commitCount} commits`
                  : `${activeExportMeta.filename} · ${formatBytes(activeExportBytes)}`
              }
              actions={
                <SegmentedControl<OutputPaneTab>
                  ariaLabel="Output workbench mode"
                  value={outputTab}
                  onChange={setOutputTab}
                  options={[
                    { value: "preview", label: "Live Preview" },
                    { value: "export", label: "Export Outputs" },
                  ]}
                />
              }
            />

            {outputTab === "preview" ? (
              <div className="h-[688px] space-y-6 overflow-y-auto bg-bg p-4">
                <section className="space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-border pb-2">
                    <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-ink">
                      Roadmap Board
                    </h2>
                    <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                      {doc.stats.phaseCount}{" "}
                      {doc.stats.phaseCount === 1 ? "phase" : "phases"} ·{" "}
                      {doc.stats.totalTasks}{" "}
                      {doc.stats.totalTasks === 1 ? "task" : "tasks"}
                    </span>
                  </div>
                  <RoadmapBoard
                    phases={doc.phases}
                    stats={doc.stats}
                    repo={previewRepo}
                  />
                </section>

                <div className="border-t border-border pt-6">
                  <section className="space-y-3">
                    <div className="flex items-center justify-between gap-2 border-b border-border pb-2">
                      <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-ink">
                        Changelog Timeline
                      </h2>
                      <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                        {doc.stats.changelogEntries}{" "}
                        {doc.stats.changelogEntries === 1 ? "entry" : "entries"}
                      </span>
                    </div>
                    <ChangelogTimeline
                      entries={doc.changelog}
                      repo={previewRepo}
                    />
                  </section>
                </div>
              </div>
            ) : (
              <div>
                {/* Export format toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-4 py-2.5">
                  <SegmentedControl<ExportFormat>
                    ariaLabel="Export format"
                    value={exportFormat}
                    onChange={setExportFormat}
                    options={[
                      { value: "html", label: EXPORT_META.html.label },
                      { value: "json", label: EXPORT_META.json.label },
                      { value: "rss", label: EXPORT_META.rss.label },
                      { value: "atom", label: EXPORT_META.atom.label },
                      { value: "markdown", label: EXPORT_META.markdown.label },
                    ]}
                  />

                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatPill
                      label="Size"
                      value={formatBytes(activeExportBytes)}
                      className="py-1"
                    />
                    <CopyButton text={activeExportContent} label="Copy" />
                    <DownloadButton
                      content={activeExportContent}
                      filename={activeExportMeta.filename}
                      mimeType={activeExportMeta.mimeType}
                      label="Download"
                    />
                  </div>
                </div>

                {/* Secondary HTML preview & theme controls */}
                {exportFormat === "html" ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-subtle px-4 py-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <SegmentedControl<HtmlViewMode>
                        ariaLabel="HTML output view"
                        value={htmlViewMode}
                        onChange={setHtmlViewMode}
                        options={[
                          { value: "code", label: "Code" },
                          { value: "rendered", label: "Rendered" },
                        ]}
                      />
                      <select
                        aria-label="HTML Theme Preset"
                        value={themeConfig.preset}
                        onChange={(e) =>
                          setThemeConfig((prev) => ({
                            ...prev,
                            preset: e.target.value as ThemePresetId,
                          }))
                        }
                        className="h-7 rounded border border-border bg-surface px-2 font-mono text-[11px] text-ink focus:outline-none"
                      >
                        {Object.values(THEME_PRESETS).map((tp) => (
                          <option key={tp.id} value={tp.id}>
                            {tp.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={themeConfig.accent ?? ""}
                        onChange={(e) =>
                          setThemeConfig((prev) => ({
                            ...prev,
                            accent: e.target.value.trim() || undefined,
                          }))
                        }
                        placeholder="#hex"
                        aria-label="Custom accent hex color"
                        className="h-7 w-20 rounded border border-border bg-surface px-2 font-mono text-[11px] text-ink focus:outline-none"
                      />
                    </div>

                    <ActionButton
                      variant="secondary"
                      size="sm"
                      onClick={handleOpenHtmlPreview}
                    >
                      <ExternalLink
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Open Preview</span>
                    </ActionButton>
                  </div>
                ) : null}

                {/* Export output body */}
                {exportFormat === "html" && htmlViewMode === "rendered" ? (
                  <iframe
                    title="Standalone HTML export preview"
                    srcDoc={bundle.html}
                    sandbox="allow-scripts"
                    className="block h-[596px] w-full border-0 bg-white"
                  />
                ) : (
                  <pre
                    tabIndex={0}
                    aria-label={`${activeExportMeta.filename} output`}
                    className={[
                      "m-0 w-full overflow-auto bg-bg p-4 font-mono text-xs leading-relaxed text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent",
                      exportFormat === "html" ? "h-[596px]" : "h-[640px]",
                    ].join(" ")}
                  >
                    <code>{activeExportContent}</code>
                  </pre>
                )}

                {/* Export footer bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface-subtle px-4 py-2 font-mono text-[10px] uppercase tracking-[0.05em] text-ink-muted">
                  <div className="flex items-center gap-2">
                    <FileCode2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{activeExportMeta.filename}</span>
                    <span className="text-border-strong">·</span>
                    <span className="normal-case tracking-normal">
                      {activeExportMeta.mimeType.split(";")[0]}
                    </span>
                  </div>
                  <span className="tabular-nums">
                    {countLines(activeExportContent)} lines · {doc.schema}
                  </span>
                </div>
              </div>
            )}
          </Pane>
        </div>
      </div>
    </div>
  );
}
