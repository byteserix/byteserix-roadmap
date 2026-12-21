# ByteSerix Roadmap (`roadpress`)

[![CI](https://github.com/byteserix/byteserix-roadmap/actions/workflows/ci.yml/badge.svg)](https://github.com/byteserix/byteserix-roadmap/actions/workflows/ci.yml)

Local-first CLI and browser studio that compiles Obsidian Markdown roadmaps and changelogs into public artifacts. Write your project plan and build-in-public log once in Markdown, then export four deterministic formats without sending data to a server.

**Live:** [https://byteserix-roadmap.vercel.app](https://byteserix-roadmap.vercel.app)

## Export Formats

Running `roadpress build` or exporting from the Web Studio produces four artifacts:

| File | Format | Purpose |
| --- | --- | --- |
| `index.html` | Standalone HTML | Self-contained static roadmap and changelog page with inline styles |
| `roadmap.json` | `roadpress/v1` JSON | Typed schema containing metadata, stats, phases, changelog, and warnings |
| `feed.xml` | RSS 2.0 XML | Syndication feed generated from dated changelog entries |
| `RELEASE.md` | Release Markdown | Categorized notes ready to paste into GitHub Releases |

## CLI Quickstart

Install dependencies first:

```bash
pnpm install
```

### Inspect notes without writing files

```bash
pnpm roadpress inspect \
  --roadmap ./docs/roadmap.md \
  --changelog ./docs/changelog.md
```

Prints project summary, phase completion counts, changelog entry count, unique commit count, and parse warnings.

### Build all four artifacts

```bash
pnpm roadpress build \
  --roadmap ./docs/roadmap.md \
  --changelog ./docs/changelog.md \
  --out ./dist/roadmap \
  --title "Acme CLI" \
  --description "Public roadmap and changelog" \
  --repo acme/acme-cli \
  --live-url https://acme-cli.dev \
  --site-url https://roadmap.acme-cli.dev
```

### WSL Fedora example (Windows Obsidian vault)

```bash
pnpm roadpress build \
  --roadmap "/mnt/c/Users/<user>/OneDrive/Belgeler/Obsidian Vault/ByteSerix/02-Projeler/ByteSerix-Hub-DevToolbox/01-Yol-Haritasi.md" \
  --changelog "/mnt/c/Users/<user>/OneDrive/Belgeler/Obsidian Vault/ByteSerix/02-Projeler/ByteSerix-Hub-DevToolbox/04-Gelisme-Gunlugu.md" \
  --out ./public/generated \
  --title "ByteSerix Hub & DevToolbox" \
  --repo byteserix/byteserix-hub \
  --live-url https://byteserix-hub.vercel.app \
  --site-url https://byteserix-roadmap.vercel.app
```

### CLI Options

| Flag | Commands | Required | Description |
| --- | --- | --- | --- |
| `--roadmap <path>` | `inspect`, `build` | Yes | Path to roadmap Markdown file |
| `--changelog <path>` | `inspect`, `build` | No | Path to changelog Markdown file |
| `--out <dir>` | `build` | Yes | Output directory for generated artifacts |
| `--title <text>` | `inspect`, `build` | No | Override project title |
| `--description <text>` | `inspect`, `build` | No | Override project description |
| `--repo <owner/name>` | `inspect`, `build` | No | GitHub repository slug for commit links |
| `--live-url <url>` | `inspect`, `build` | No | Live application URL |
| `--site-url <url>` | `inspect`, `build` | No | Canonical site URL for RSS feed links |
| `-h`, `--help` | all | No | Show CLI help text |

## Web App & Studio

Run the local Next.js app:

```bash
pnpm dev
```

Routes:

- `/` — Live showcase compiled from `ByteSerix/02-Projeler/ByteSerix-Hub-DevToolbox/` with interactive phase/task filtering, changelog timeline, and direct links to all four generated artifacts under `/generated/`.
- `/studio` — Browser-local editor and compiler (`LOCAL · 0 KB SENT`). Paste or load Markdown files, edit metadata, inspect live preview and warnings, and copy or download all four output formats locally.
- `/cli` — Full CLI reference, `roadpress/v1` schema overview, and GitHub Actions example.

## Stack

- Next.js 15 (App Router) & React 19
- TypeScript 5.8 (strict)
- Tailwind CSS v4 with CSS design tokens (`light` / `dark`)
- `js-yaml` for frontmatter parsing
- `lucide-react` icons
- `tsx` for executing `cli/index.ts`
- Vitest for unit tests

## Verification Commands

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

## License

Licensed under the [MIT License](./LICENSE).
