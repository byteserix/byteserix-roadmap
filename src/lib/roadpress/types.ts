export type PhaseStatus = "shipped" | "active" | "planned";

export type ChangelogCategory =
  | "added"
  | "changed"
  | "fixed"
  | "decisions"
  | "notes";

export interface ParseWarning {
  source: "roadmap" | "changelog" | "frontmatter";
  line?: number;
  message: string;
}

export interface RoadmapItem {
  id: string;
  text: string;
  done: boolean;
  commits: string[];
  links: string[];
  line: number;
}

export interface RoadmapPhase {
  id: string;
  index: string;
  heading: string;
  title: string;
  status: PhaseStatus;
  summary?: string;
  milestone?: string;
  items: RoadmapItem[];
  doneCount: number;
  totalCount: number;
  progressPercent: number;
}

export interface ChangelogSection {
  title: string;
  category: ChangelogCategory;
  items: RoadmapItem[];
}

export interface ChangelogEntry {
  id: string;
  date: string;
  title: string;
  summary?: string;
  sections: ChangelogSection[];
  commits: string[];
}

export interface ProjectMeta {
  title: string;
  description?: string;
  repo?: string;
  liveUrl?: string;
  siteUrl?: string;
  updatedAt?: string;
  tags: string[];
  status?: string;
}

export interface RoadmapStats {
  phaseCount: number;
  shippedPhases: number;
  activePhases: number;
  plannedPhases: number;
  totalTasks: number;
  doneTasks: number;
  openTasks: number;
  progressPercent: number;
  changelogEntries: number;
  commitCount: number;
}

export interface CompiledRoadmapDocument {
  schema: "roadpress/v1";
  generatedAt: string;
  meta: ProjectMeta;
  stats: RoadmapStats;
  phases: RoadmapPhase[];
  changelog: ChangelogEntry[];
  warnings: ParseWarning[];
}

export interface ExportBundle {
  html: string;
  json: string;
  rss: string;
  markdown: string;
}

export interface CompileInput {
  roadmapMarkdown: string;
  changelogMarkdown?: string;
  meta?: Partial<ProjectMeta>;
  generatedAt?: string;
}
