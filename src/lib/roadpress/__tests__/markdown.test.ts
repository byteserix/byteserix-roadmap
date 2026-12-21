import { describe, expect, it } from "vitest";
import {
  cleanObsidianInline,
  extractCallouts,
  extractCommitShas,
  parseFrontmatter,
  resolveWikilinks,
  slugify,
  stripMarkdownFormatting,
  stripObsidianComments,
} from "../markdown";

describe("parseFrontmatter", () => {
  it("parses valid YAML frontmatter and keeps ISO dates as strings", () => {
    const raw = `---
title: ByteSerix Hub — Yol Haritası
date: 2026-12-21
tags:
  - byteserix
  - devtoolbox
status: active
---

# Heading
Body text`;

    const result = parseFrontmatter(raw);
    expect(result.warnings).toEqual([]);
    expect(result.frontmatter).toEqual({
      title: "ByteSerix Hub — Yol Haritası",
      date: "2026-12-21",
      tags: ["byteserix", "devtoolbox"],
      status: "active",
    });
    expect(result.lineOffset).toBe(8);
    expect(result.body.startsWith("\n# Heading")).toBe(true);
  });

  it("handles documents without frontmatter", () => {
    const raw = "# Title\n\nParagraph";
    const result = parseFrontmatter(raw);
    expect(result.frontmatter).toEqual({});
    expect(result.body).toBe(raw);
    expect(result.lineOffset).toBe(0);
    expect(result.warnings).toEqual([]);
  });

  it("reports warnings on unclosed frontmatter and invalid YAML", () => {
    const unclosed = "---\ntitle: Oops\nno closing fence";
    const res1 = parseFrontmatter(unclosed);
    expect(res1.warnings).toHaveLength(1);
    expect(res1.warnings[0].source).toBe("frontmatter");

    const invalid = "---\ntitle: [unterminated\n---\nBody";
    const res2 = parseFrontmatter(invalid);
    expect(res2.warnings).toHaveLength(1);
    expect(res2.warnings[0].message).toContain("Failed to parse YAML frontmatter");
  });

  it("warns when frontmatter is not a mapping object", () => {
    const listFm = "---\n- one\n- two\n---\nBody";
    const result = parseFrontmatter(listFm);
    expect(result.frontmatter).toEqual({});
    expect(result.warnings).toHaveLength(1);
  });
});

describe("stripObsidianComments", () => {
  it("removes inline and multiline Obsidian comments", () => {
    const input = `Visible %%secret%% text
Before
%%
hidden line 1
hidden line 2
%%
After`;
    expect(stripObsidianComments(input)).toBe("Visible  text\nBefore\n\nAfter");
  });
});

describe("resolveWikilinks", () => {
  it("resolves plain, piped, and escaped-pipe wikilinks while collecting targets", () => {
    const input =
      "See [[00-ByteSerix-Dashboard|ByteSerix HQ]], [[01-Yol-Haritasi\\|Yol Haritası]], and [[Standalone-Note]].";
    const result = resolveWikilinks(input);
    expect(result.text).toBe("See ByteSerix HQ, Yol Haritası, and Standalone-Note.");
    expect(result.links).toEqual([
      "00-ByteSerix-Dashboard",
      "01-Yol-Haritasi",
      "Standalone-Note",
    ]);
  });

  it("deduplicates repeated link targets", () => {
    const result = resolveWikilinks("[[NoteA|First]] and [[NoteA|Second]]");
    expect(result.text).toBe("First and Second");
    expect(result.links).toEqual(["NoteA"]);
  });
});

describe("cleanObsidianInline", () => {
  it("resolves wikilinks, strips highlights and comments, and trims whitespace", () => {
    const input = "Deploy ==v1.0 MVP== via [[Vercel|Vercel Cloud]] %%note%%   ";
    expect(cleanObsidianInline(input)).toBe("Deploy v1.0 MVP via Vercel Cloud");
  });
});

describe("extractCommitShas", () => {
  it("extracts unique lowercase 7-40 char hex SHAs inside backticks", () => {
    const input =
      "Commits `30f90c6`, `083d0be`, duplicate `30f90c6`, short `abc12`, upper `ABCDEF1`, non-hex `xyz1234`, full `0123456789abcdef0123456789abcdef01234567`.";
    expect(extractCommitShas(input)).toEqual([
      "30f90c6",
      "083d0be",
      "0123456789abcdef0123456789abcdef01234567",
    ]);
  });
});

describe("stripMarkdownFormatting", () => {
  it("produces clean plain text", () => {
    const input = "**Shipped** [[Docs|docs]] with `pnpm build` and [link](https://example.com) ==now==";
    expect(stripMarkdownFormatting(input)).toBe("Shipped docs with pnpm build and link now");
  });
});

describe("extractCallouts", () => {
  it("extracts callout type, title, and body", () => {
    const input = `Intro paragraph

> [!tip] Priority Rule
> Ship Phase 1 first.
> Gather user feedback.

> [!note]- Collapsed
> Hidden details`;
    const callouts = extractCallouts(input);
    expect(callouts).toEqual([
      {
        type: "tip",
        title: "Priority Rule",
        body: "Ship Phase 1 first.\nGather user feedback.",
      },
      {
        type: "note",
        title: "Collapsed",
        body: "Hidden details",
      },
    ]);
  });
});

describe("slugify", () => {
  it("transliterates Turkish characters cleanly", () => {
    expect(slugify("Gelişme Günlüğü — v1.0 Çıkış")).toBe("gelisme-gunlugu-v1-0-cikis");
  });
});
