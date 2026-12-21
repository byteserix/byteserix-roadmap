import { describe, expect, it } from "vitest";
import {
  exportAllBundles,
  exportChangelogRss,
  exportReleaseMarkdown,
  exportRoadmapJson,
  exportStandaloneHtml,
} from "../exporters";
import { compileRoadpress } from "../parser";
import { STUDIO_PRESETS } from "../presets";

function buildSampleDoc(overrides?: { title?: string; description?: string }) {
  const preset = STUDIO_PRESETS[0];
  return compileRoadpress({
    roadmapMarkdown: preset.roadmapMarkdown,
    changelogMarkdown: preset.changelogMarkdown,
    meta: {
      ...preset.meta,
      ...overrides,
    },
    generatedAt: "2026-12-21T00:00:00Z",
  });
}

describe("exportRoadmapJson", () => {
  it("outputs valid pretty-printed JSON matching roadpress/v1 schema", () => {
    const doc = buildSampleDoc();
    const json = exportRoadmapJson(doc);
    const parsed = JSON.parse(json) as typeof doc;
    expect(parsed.schema).toBe("roadpress/v1");
    expect(parsed.stats.phaseCount).toBe(doc.stats.phaseCount);
    expect(parsed.generatedAt).toBe("2026-12-21T00:00:00Z");
  });
});

describe("exportStandaloneHtml", () => {
  it("renders self-contained HTML with theme toggle, task filters, and commit links", () => {
    const doc = buildSampleDoc();
    const html = exportStandaloneHtml(doc);
    expect(html).toContain("<!doctype html>");
    expect(html).toContain("id=\"theme-toggle\"");
    expect(html).toContain("data-filter=\"open\"");
    expect(html).toContain("https://github.com/example/pulseboard/commit/a1b2c3d");
    expect(html).not.toMatch(/<script\s+src=/i);
    expect(html).not.toMatch(/<link\s+rel="stylesheet"\s+href="http/i);
  });

  it("escapes untrusted HTML/XSS characters in titles and descriptions", () => {
    const doc = buildSampleDoc({
      title: `Roadmap <script>alert("xss")</script> & More`,
      description: `<img src=x onerror=alert(1)>`,
    });
    const html = exportStandaloneHtml(doc);
    expect(html).not.toContain("<script>alert(");
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;");
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
  });
});

describe("exportChangelogRss", () => {
  it("produces valid RSS 2.0 XML with escaped entities and deterministic dates", () => {
    const doc = buildSampleDoc({
      title: `Pulseboard & Friends <Beta>`,
    });
    const xml = exportChangelogRss(doc);
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('<rss version="2.0"');
    expect(xml).toContain("Pulseboard &amp; Friends &lt;Beta&gt; Changelog");
    expect(xml).toContain("<lastBuildDate>Mon, 21 Dec 2026 00:00:00 GMT</lastBuildDate>");
    expect(xml).toContain("<pubDate>Tue, 15 Dec 2026 00:00:00 GMT</pubDate>");
    expect(xml).toContain("<guid isPermaLink=\"false\">");
  });
});

describe("exportReleaseMarkdown", () => {
  it("renders summary table, phases, latest changelog, and commit links", () => {
    const doc = buildSampleDoc();
    const md = exportReleaseMarkdown(doc);
    expect(md).toContain("# Pulseboard — Public Roadmap");
    expect(md).toContain("## Summary");
    expect(md).toContain("## Phases");
    expect(md).toContain("## Latest Changelog — 2026-12-15: Alerting Beta Rollout");
    expect(md).toContain("[`a1b2c3d`](https://github.com/example/pulseboard/commit/a1b2c3d)");
  });
});

describe("exportAllBundles", () => {
  it("returns all four export formats and presets compile cleanly", () => {
    for (const preset of STUDIO_PRESETS) {
      const doc = compileRoadpress({
        roadmapMarkdown: preset.roadmapMarkdown,
        changelogMarkdown: preset.changelogMarkdown,
        meta: preset.meta,
      });
      expect(doc.warnings).toEqual([]);
      const bundle = exportAllBundles(doc);
      expect(bundle.json.length).toBeGreaterThan(0);
      expect(bundle.html.length).toBeGreaterThan(0);
      expect(bundle.rss.length).toBeGreaterThan(0);
      expect(bundle.markdown.length).toBeGreaterThan(0);
    }
  });
});
