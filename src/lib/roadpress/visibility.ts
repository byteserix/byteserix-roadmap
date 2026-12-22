import type {
  Audience,
  CompiledRoadmapDocument,
  PhaseStatus,
  RoadmapPhase,
  RoadmapStats,
} from "./types";

function isHiddenVisibility(v: string | undefined): boolean {
  return v === "private" || v === "internal";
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

function recomputePhaseStatus(
  phase: RoadmapPhase,
  doneCount: number,
  totalCount: number,
): PhaseStatus {
  if (phase.status === "shipped" && totalCount === 0) return "shipped";
  if (totalCount > 0 && doneCount === totalCount) return "shipped";
  if (doneCount > 0 && doneCount < totalCount) return "active";
  return phase.status === "active" ? "active" : "planned";
}

export function filterDocumentByAudience(
  doc: CompiledRoadmapDocument,
  audience: Audience = "public",
): CompiledRoadmapDocument {
  if (audience === "all") {
    return doc;
  }

  let hiddenPrivateCount = 0;

  const phases = doc.phases
    .filter((phase) => {
      if (isHiddenVisibility(phase.visibility)) {
        hiddenPrivateCount += 1 + phase.items.length;
        return false;
      }
      return true;
    })
    .map((phase) => {
      const items = phase.items.filter((item) => {
        if (isHiddenVisibility(item.visibility)) {
          hiddenPrivateCount += 1;
          return false;
        }
        return true;
      });
      if (items.length === phase.items.length) {
        return phase;
      }
      const totalCount = items.length;
      const doneCount = items.filter((item) => item.done).length;
      const progressPercent =
        totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;
      return {
        ...phase,
        items,
        totalCount,
        doneCount,
        progressPercent,
        status: recomputePhaseStatus(phase, doneCount, totalCount),
      };
    });

  const changelog = doc.changelog
    .filter((entry) => {
      if (isHiddenVisibility(entry.visibility)) {
        hiddenPrivateCount += 1;
        return false;
      }
      return true;
    })
    .map((entry) => {
      const sections = entry.sections
        .map((section) => {
          const items = section.items.filter((item) => {
            if (isHiddenVisibility(item.visibility)) {
              hiddenPrivateCount += 1;
              return false;
            }
            return true;
          });
          return { ...section, items };
        })
        .filter((section) => section.items.length > 0);

      const commitLists = sections.flatMap((s) =>
        s.items.filter((i) => i.commits.length > 0).map((i) => i.commits),
      );
      return {
        ...entry,
        sections,
        commits: collectUniqueCommits(commitLists),
      };
    });

  if (hiddenPrivateCount === 0) {
    return doc;
  }

  const categoryCounts: Record<string, number> = {};
  for (const phase of phases) {
    if (phase.category) {
      categoryCounts[phase.category] =
        (categoryCounts[phase.category] ?? 0) + 1;
    }
    for (const item of phase.items) {
      if (item.category) {
        categoryCounts[item.category] =
          (categoryCounts[item.category] ?? 0) + 1;
      }
    }
  }

  const commitLists: string[][] = [];
  for (const phase of phases) {
    for (const item of phase.items) {
      if (item.commits.length > 0) commitLists.push(item.commits);
    }
  }
  for (const entry of changelog) {
    if (entry.commits.length > 0) commitLists.push(entry.commits);
  }

  const totalTasks = phases.reduce((sum, p) => sum + p.totalCount, 0);
  const doneTasks = phases.reduce((sum, p) => sum + p.doneCount, 0);
  const stats: RoadmapStats = {
    ...doc.stats,
    phaseCount: phases.length,
    shippedPhases: phases.filter((p) => p.status === "shipped").length,
    activePhases: phases.filter((p) => p.status === "active").length,
    plannedPhases: phases.filter((p) => p.status === "planned").length,
    totalTasks,
    doneTasks,
    openTasks: totalTasks - doneTasks,
    progressPercent:
      totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0,
    changelogEntries: changelog.length,
    commitCount: collectUniqueCommits(commitLists).length,
    hiddenPrivateCount,
  };

  if (Object.keys(categoryCounts).length > 0) {
    stats.categories = categoryCounts;
  } else {
    delete stats.categories;
  }

  return {
    ...doc,
    stats,
    phases,
    changelog,
  };
}
