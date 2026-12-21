import type { ProjectMeta } from "./types";

export interface StudioPreset {
  id: string;
  label: string;
  description: string;
  meta: Partial<ProjectMeta>;
  roadmapMarkdown: string;
  changelogMarkdown: string;
}

export const STUDIO_PRESETS: StudioPreset[] = [
  {
    id: "micro-saas",
    label: "Micro-SaaS Launch",
    description: "Indie billing & status-page SaaS roadmap with active beta phase.",
    meta: {
      title: "Pulseboard — Public Roadmap",
      description: "Lightweight uptime monitoring and status pages for small engineering teams.",
      repo: "example/pulseboard",
      liveUrl: "https://pulseboard.example.com",
      siteUrl: "https://pulseboard.example.com",
    },
    roadmapMarkdown: `---
title: Pulseboard — Public Roadmap
date: 2026-12-15
tags:
  - saas
  - monitoring
  - status-page
status: active
---

# Pulseboard — Public Roadmap

Internal brief: [[Product-Spec|Product Spec]] · Pricing notes: [[Pricing-Model|Pricing]]

\`\`\`mermaid
flowchart LR
  P1["Phase 1: MVP"] --> P2["Phase 2: Alerting"] --> P3["Phase 3: Teams"]
\`\`\`

## Phase 1 — Core Monitoring MVP (Shipped)

Goal: Reliable HTTP/TCP uptime probes with a crisp public status page.

- [x] Probe worker pool with 30-second checks (\`a1b2c3d\`)
- [x] Incident timeline and public status page route (\`e4f5a6b\`)
- [x] Magic-link auth and single-workspace billing (\`c7d8e9f\`)
- [x] Zero-downtime deployment pipeline (\`112233a\`)

**Milestone (M1 — Shipped):** First 25 paying teams monitoring 400+ endpoints.

## Phase 2 — Smart Alerting & Integrations (Active)

Goal: Route incidents to the exact channel on-call engineers actually watch.

- [x] Slack webhook and email notification templates (\`445566b\`)
- [x] Alert fatigue cooldown windows (\`778899c\`)
- [ ] PagerDuty & Discord escalation policies
- [ ] Scheduled maintenance banners on public status pages

**Milestone (M2):** Sub-60s alert delivery across 4 notification channels.

## Phase 3 — Teams & White-Label (Planned)

Goal: Support agencies managing multiple client status pages.

- [ ] Role-based access control (Admin / Editor / Viewer)
- [ ] Custom domain SSL automation
- [ ] Audit log CSV and webhook export
`,
    changelogMarkdown: `---
title: Pulseboard — Changelog
date: 2026-12-15
tags:
  - changelog
status: active
---

## 2026-12-15 — Alerting Beta Rollout

### Added
- Slack webhook delivery with rich incident attachments (\`445566b\`)
- Configurable alert cooldown windows per endpoint (\`778899c\`)

### Fixed
- Prevented duplicate recovery emails when two probe regions recover simultaneously

### Decisions
- Kept notification queues in Postgres (\`FOR UPDATE SKIP LOCKED\`) to avoid running Redis for v1.

## 2026-12-01 — v1.0 Monitoring MVP

### Shipped
- Core probe worker pool and status page renderer (\`a1b2c3d\`, \`e4f5a6b\`)
- Magic-link authentication and billing checkout (\`c7d8e9f\`)
- Automated production release pipeline (\`112233a\`)
`,
  },
  {
    id: "cli-tool",
    label: "Open-Source CLI Tool",
    description: "Developer CLI utility roadmap with release milestones and commits.",
    meta: {
      title: "envlint — Roadmap & Releases",
      description: "Fast zero-dependency .env schema validator and diff tool for CI pipelines.",
      repo: "example/envlint",
      liveUrl: "https://envlint.example.dev",
      siteUrl: "https://envlint.example.dev",
    },
    roadmapMarkdown: `---
title: envlint — Roadmap & Releases
date: 2026-12-18
tags:
  - cli
  - devtools
  - open-source
status: active
---

# envlint — Roadmap & Releases

## Phase 1 — Validator Core (Shipped)

Goal: Parse \`.env\` files strictly and catch missing or malformed keys in under 10ms.

- [x] Zero-dependency dotenv lexer with line-accurate diagnostics (\`9a8b7c6\`)
- [x] Schema rules for URL, port, boolean, integer, and enum values (\`6d5e4f3\`)
- [x] Exit code contract for CI gates (\`3c2b1a0\`)

**Milestone (v0.5):** Published to npm and verified across Linux, macOS, and Windows.

## Phase 2 — DX & CI Integration (Active)

Goal: Make adoption effortless in existing monorepos and GitHub Actions.

- [x] \`envlint diff\` command comparing \`.env.example\` and local \`.env\` (\`2f3e4d5\`)
- [ ] GitHub Action wrapper with inline PR annotations
- [ ] JSON and SARIF output formats for security scanners

**Milestone (v1.0):** Stable CLI flags and documented schema format.

## Phase 3 — Editor & Monorepo Polish (Planned)

Goal: Surface configuration drift directly in the editor.

- [ ] VS Code inline warnings extension
- [ ] Multi-package workspace discovery (\`pnpm-workspace.yaml\`)
`,
    changelogMarkdown: `---
title: envlint — Changelog
date: 2026-12-18
tags:
  - cli
  - changelog
status: active
---

## 2026-12-18 — Diff Command & Strict Parsing

### Added
- Added \`envlint diff\` to highlight missing, extra, and renamed keys (\`2f3e4d5\`)

### Changed
- Improved diagnostic messages with exact file line numbers and offending key names

### Fixed
- Handled quoted multiline values with trailing inline comments cleanly

## 2026-12-08 — v0.5 Core Release

### Added
- Zero-dependency dotenv lexer and validator engine (\`9a8b7c6\`, \`6d5e4f3\`)
- Deterministic exit codes for CI pipelines (\`3c2b1a0\`)
`,
  },
];
