import { describe, expect, it } from "vitest";
import {
  generateChangelogFromCommits,
  generateChangelogFromRoadmap,
  parseConventionalCommit,
  suggestBumpFromCommitRecords,
} from "../changelog-gen";
import {
  exportAllBundles,
  exportChangelogAtom,
  exportStandaloneHtml,
} from "../exporters";
import {
  formatGitHubReleasePayload,
  issuesToRoadmapMarkdown,
  projectItemsToRoadmapMarkdown,
  releasesToChangelogMarkdown,
} from "../github";
import { compileRoadpress } from "../parser";
import {
  bumpSemver,
  compareSemver,
  extractSemverFromText,
  isValidSemver,
} from "../semver";
import { renderThemeCssOverrides, resolveThemeConfig } from "../theme";
import { validateRoadpressMarkdown } from "../validator";

describe("semver utilities", () => {
  it("validates, compares, bumps, and extracts SemVer versions", () => {
    expect(isValidSemver("1.2.3")).toBe(true);
    expect(isValidSemver("v2.0.0-alpha.1")).toBe(true);
    expect(isValidSemver("1.2")).toBe(false);
    expect(compareSemver("1.2.0", "1.10.0")).toBeLessThan(0);
    expect(compareSemver("2.0.0-alpha.1", "2.0.0")).toBeLessThan(0);
    expect(bumpSemver("1.2.3", "minor")).toBe("1.3.0");
    expect(bumpSemver("v1.2.3", "major")).toBe("v2.0.0");
    expect(bumpSemver("1.2.3", "patch")).toBe("1.2.4");
    expect(bumpSemver("1.2.3-alpha.1", "prerelease")).toBe("1.2.3-alpha.2");
    expect(extractSemverFromText("2026-12-22 — v2.1.0 Release")).toBe("2.1.0");
  });
});

describe("categories, visibility, and public/private filtering", () => {
  const mixedMd = `---
title: Mixed Roadmap
version: 1.4.0
---

## Phase 1 — Public Work [feature]
- [x] Ship Atom feed [api] #12 (\`abc1234\`)
- [ ] Secret billing migration [private] (\`def5678\`)

## Phase 2 — Internal Ops [internal]
- [x] Rotate keys [security]
`;

  it("hides private/internal phases and items for public audience", () => {
    const pubDoc = compileRoadpress({ roadmapMarkdown: mixedMd, audience: "public" });
    expect(pubDoc.phases).toHaveLength(1);
    expect(pubDoc.phases[0].items).toHaveLength(1);
    expect(pubDoc.phases[0].items[0].category).toBe("api");
    expect(pubDoc.phases[0].items[0].issueNumber).toBe(12);
    expect(pubDoc.stats.hiddenPrivateCount).toBe(3);
    expect(pubDoc.stats.doneTasks).toBe(1);
    expect(pubDoc.stats.totalTasks).toBe(1);
    expect(pubDoc.stats.progressPercent).toBe(100);
    expect(pubDoc.meta.version).toBe("1.4.0");
  });

  it("preserves private/internal entries when audience is all", () => {
    const allDoc = compileRoadpress({ roadmapMarkdown: mixedMd, audience: "all" });
    expect(allDoc.phases).toHaveLength(2);
    expect(allDoc.phases[0].items).toHaveLength(2);
    expect(allDoc.phases[1].visibility).toBe("internal");
  });
});

describe("Markdown validator", () => {
  it("reports clean document as valid with 0 issues", () => {
    const rep = validateRoadpressMarkdown(
      "## Phase 1 — Core\n- [x] Done task\n",
      "## 2026-12-22 — v1.0.0 Release\n### Added\n- Shipped\n",
    );
    expect(rep.valid).toBe(true);
    expect(rep.errorCount).toBe(0);
    expect(rep.warningCount).toBe(0);
  });

  it("catches unclosed fence, invalid semver, invalid date, and out-of-order changelog", () => {
    const rep = validateRoadpressMarkdown(
      "---\nversion: badver\n---\n## Phase 1 — Empty\n```ts\nconst x = 1;\n",
      "## 2026-02-30 — Bad Date\n## 2026-12-22 — Newer After Older\n",
    );
    expect(rep.valid).toBe(false);
    const codes = rep.issues.map((i) => i.code);
    expect(codes).toContain("invalid-semver");
    expect(codes).toContain("unclosed-code-fence");
    expect(codes).toContain("invalid-date");
    expect(codes).toContain("changelog-order");
  });
});

describe("auto changelog generation", () => {
  it("groups conventional commits and infers SemVer bump", () => {
    const parsed = parseConventionalCommit("feat(api)!: switch to v2 schema");
    expect(parsed.breaking).toBe(true);
    expect(parsed.section).toBe("Breaking");

    const commits = [
      { sha: "1111111", subject: "feat(cli): add validate command", date: "2026-12-22" },
      { sha: "2222222", subject: "fix(rss): escape ampersands", date: "2026-12-22" },
    ];
    expect(suggestBumpFromCommitRecords(commits)).toBe("minor");
    const md = generateChangelogFromCommits(commits, { version: "2.0.0" });
    expect(md).toContain("## 2026-12-22 — v2.0.0 Release");
    expect(md).toContain("### Added");
    expect(md).toContain("### Fixed");
  });

  it("generates changelog from shipped roadmap items", () => {
    const doc = compileRoadpress({
      roadmapMarkdown: "## Phase 1 — Core\n- [x] Shipped feature (`abc1234`)\n- [ ] Open item\n",
      generatedAt: "2026-12-22T00:00:00Z",
    });
    const md = generateChangelogFromRoadmap(doc, { version: "1.1.0" });
    expect(md).toContain("v1.1.0");
    expect(md).toContain("Shipped feature");
    expect(md).not.toContain("Open item");
  });
});

describe("GitHub mappers", () => {
  it("maps Releases, Issues, and Projects v2 into Markdown and release payloads", () => {
    const relMd = releasesToChangelogMarkdown([
      { tag_name: "v1.2.0", name: "v1.2.0 — Feeds", body: "- Added Atom feed", published_at: "2026-12-20T00:00:00Z" },
    ]);
    expect(relMd).toContain("## 2026-12-20 — v1.2.0 — Feeds");

    const issueMd = issuesToRoadmapMarkdown([
      { number: 7, title: "Add Atom XML", state: "closed", labels: [{ name: "enhancement" }], milestone: { title: "v2.0" } },
      { number: 8, title: "Fix typo", state: "open", labels: ["bug"] },
    ]);
    expect(issueMd).toContain("## Phase 1 — v2.0 (Shipped)");
    expect(issueMd).toContain("[feature]");
    expect(issueMd).toContain("[bug]");

    const projMd = projectItemsToRoadmapMarkdown("My Project", [
      { title: "Build API", status: "Done", issueNumber: 15, labels: ["api"] },
    ]);
    expect(projMd).toContain("## Phase 1 — Done");
    expect(projMd).toContain("- [x] Build API #15 [api]");

    const doc = compileRoadpress({
      roadmapMarkdown: "## Phase 1 — Core\n- [x] Ready\n",
      meta: { title: "RoadPress", version: "1.0.0" },
    });
    const payload = formatGitHubReleasePayload(doc, { bump: "minor" });
    expect(payload.tag_name).toBe("v1.1.0");
    expect(payload.body).toContain("# RoadPress (v1.1.0)");
  });
});

describe("Atom 1.0 feed & HTML theme customization", () => {
  it("exports valid Atom 1.0 XML and themed standalone HTML", () => {
    const doc = compileRoadpress({
      roadmapMarkdown: "## Phase 1 — Core\n- [x] Item\n",
      changelogMarkdown: "## 2026-12-22 — v2.0.0 Release\n### Added\n- Atom & theme support\n",
      meta: { title: "RoadPress", siteUrl: "https://roadpress.dev", version: "2.0.0" },
    });

    const atom = exportChangelogAtom(doc);
    expect(atom).toContain('<feed xmlns="http://www.w3.org/2005/Atom">');
    expect(atom).toContain('<link href="https://roadpress.dev/atom.xml" rel="self" type="application/atom+xml" />');
    expect(atom).toContain("Atom &amp; theme support");
    expect(atom).toContain('<category term="added" label="Added" />');

    const theme = resolveThemeConfig({ preset: "forest", accent: "#0F766E", radius: "rounded" });
    expect(theme.lightAccent).toBe("#0F766E");
    expect(renderThemeCssOverrides(theme)).toContain("#0F766E");

    const html = exportStandaloneHtml(doc, { preset: "forest", accent: "#0F766E" });
    expect(html).toContain("#0F766E");
    expect(html).toContain("v2.0.0");

    const bundle = exportAllBundles(doc);
    expect(bundle.atom.length).toBeGreaterThan(0);
  });
});
