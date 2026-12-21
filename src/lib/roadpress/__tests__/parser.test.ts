import { describe, expect, it } from "vitest";
import { compileRoadpress, parseChangelogMarkdown, parseRoadmapMarkdown } from "../parser";

const REAL_BYTESERIX_ROADMAP = `---
title: ByteSerix Hub & DevToolbox — Yol Haritası
date: 2026-12-21
tags:
  - byteserix
  - devtoolbox
  - yol-haritasi
status: active
---

# ByteSerix Hub & DevToolbox — Yol Haritası

Üst hub: [[00-ByteSerix-Dashboard|ByteSerix HQ]] · Ürün özeti: [[00-Genel-Bakis|Genel Bakış]]

\`\`\`mermaid
flowchart LR
    F1["Faz 1: v1 MVP\\n(8 Araç + Hub)"] --> F2["Faz 2: UX & Power Features\\n(PWA, Kısayollar, Paylaşım)"]
    F2 --> F3["Faz 3: ByteSerix Suite\\n(Ekosistem Entegrasyonu)"]
\`\`\`

## Faz 1 — v1.0 MVP (Tamamlandı)

Hedef: Güvenilir, hızlı, tamamen test edilmiş 8 temel araç ve tutarlı bir tasarım sistemiyle ilk herkese açık sürüm.

- [x] GitHub deposu (\`byteserix/byteserix-hub\`) ve ilk iskelet (\`30f90c6\`)
- [x] Tasarım token'ları ve araç kayıt defteri (\`083d0be\`)
- [x] Ana kabuk: \`Topbar\`, \`ToolboxSidebar\`, \`CommandPalette\`, \`ThemeProvider\`, \`FavoritesProvider\`, \`Primitives\` (\`6508b83\`)
- [x] Hub (\`/\`), Araç Dizini (\`/tools\`) ve Yol Haritası (\`/roadmap\`) sayfaları (\`6508b83\`)
- [x] 8 saf TypeScript araç motoru (\`src/lib/tools/*.ts\`) ve Vitest birim testleri — 38/38 geçti (\`af0f2c5\`)
- [x] 8 araç arayüzü (\`/tools/<slug>\`) (\`afc477e\`, \`41d6ea8\`)
- [x] Kalite kapıları ve canlı tarayıcı QA: \`typecheck\`, \`lint\`, \`test\`, \`build\` (14/14 sayfa) ve QA düzeltmeleri (\`5d7c4b4\`)
- [x] v1.0 \`README.md\` ve MIT \`LICENSE\` (\`dd99dc7\`)
- [x] Canlı deploy (\`https://byteserix-hub.vercel.app\`, Vercel \`byte-serix\`)
- [ ] İlk lansman paylaşımı (build-in-public)

**Kilometre Taşı (M1 — Tamamlandı):** Tüm 8 araç \`LOCAL · 0 KB SENT\` garantisiyle doğrulandı, 38/38 birim test ve tarayıcı denetiminden geçti.

## Faz 2 — UX & Power Features (Planlanan)

Hedef: Günlük tekrar kullanım hızını artıran çevrimdışı ve güç kullanıcı özellikleri.

- [ ] PWA / offline çalışma desteği (uçakta veya izole ağda erişim)
- [ ] Araç bazlı klavye kısayolları ve son kullanılan girdilerin opsiyonel yerel geçmişi (\`localStorage\`)
- [ ] URL fragment (\`#...\`) tabanlı yerel paylaşım (sunucuya veri gitmeden durum aktarımı)
- [ ] Dosya sürükle-bırak (JSON/YAML/TOML/Diff için) ve tek tık indirme
- [ ] Yeni araç adayları: SQL Formatter, Color Contrast / Token Checker, CIDR / IP Calculator, Markdown Table Builder
- [ ] Otomatik GitHub Actions CI hattı (PR'larda lint/test/typecheck)

**Kilometre Taşı (M2):** Offline çalışan, dosya girdi/çıktısı destekleyen v1.5 sürümü.

## Faz 3 — Ekosistem & ByteSerix Suite Entegrasyonu (Ufuk)

Hedef: DevToolbox'ı [[Gelecek-Uygulamalar|ByteSerix Suite]] araçlarıyla aynı tasarım dili ve tek merkez altında buluşturmak.

- [ ] Hub katalogunun yeni açık kaynak ByteSerix araçlarıyla genişletilmesi
- [ ] Obsidian -> Public Roadmap & Changelog üreticisinin \`/roadmap\` sayfasını beslemesi
- [ ] Ortak tasarım token paketinin (Drafting Paper / Carbon Bench) projeler arası paylaşılması
- [ ] CLI / masaüstü eşlenik sürümlerin (gerekirse Tauri veya hafif CLI) değerlendirilmesi

**Kilometre Taşı (M3):** Birden fazla bağımsız aracın tek bir tutarlı mühendislik ekosistemi olarak yayınlanması.

> [!tip] Öncelik Kuralı
> Faz 2 ve Faz 3 maddeleri Faz 1 stabil yayınlandıktan ve gerçek kullanıcı geri bildirimi toplandıktan sonra sıralanır.`;

const REAL_BYTESERIX_CHANGELOG = `---
title: ByteSerix Hub & DevToolbox — Gelişme Günlüğü
date: 2026-12-21
tags:
  - byteserix
  - devtoolbox
  - changelog
  - build-in-public
status: active
---

# Gelişme Günlüğü (Build-in-Public Changelog)

Üst hub: [[00-ByteSerix-Dashboard|ByteSerix HQ]] · Yol haritası: [[01-Yol-Haritasi|Yol Haritası]]

Bu not, mimari kararları, önemli commit'leri ve sürüm kilometre taşlarını tarih sırasıyla (en yeni üstte) kaydeder.

## 2026-12-21 — v1.0 MVP Tamamlandı

### Tamamlananlar
- **8 Atomic Commit & GitHub Push (\`main\`):** \`https://github.com/byteserix/byteserix-hub\`
  - \`30f90c6\` — \`chore: scaffold byteserix-hub with Next.js, TypeScript, Tailwind, and Vitest\`
  - \`083d0be\` — \`feat(core): define ByteSerix design tokens and DevToolbox registry\`
  - \`6508b83\` — \`feat(hub): implement ByteSerix design system, hub pages, workbench shell, and Ctrl+K palette\`
  - \`af0f2c5\` — \`feat(engines): add pure client-side engines and Vitest suites for all 8 DevToolbox tools\`
  - \`afc477e\` — \`feat(tools): add UI for Format Converter, JWT Inspector, Regex Tester, and Cron Builder\`
  - \`41d6ea8\` — \`feat(tools): add UI for Encoder, Generators, Text/JSON Diff, and Timestamp Converter\`
  - \`5d7c4b4\` — \`fix(tools): resolve RegexTool hydration mismatch, Timestamp microsecond label, and duplicate page titles\`
  - \`dd99dc7\` — \`docs: add README and MIT license for ByteSerix Hub\`
- **Doğrulama Kapıları:**
  - \`pnpm typecheck\` (\`tsc --noEmit\`): 0 hata
  - \`pnpm lint\` (\`eslint\`): 0 hata, 0 uyarı
  - \`pnpm test\` (\`vitest run\`): **8/8 dosya, 38/38 test geçti**
  - \`pnpm build\` (\`next build\`): **14/14 statik sayfa** üretildi
  - Canlı Tarayıcı QA (\`http://localhost:3000\`): Light (*Drafting Paper*) & Dark (*Carbon Bench*) temaları, \`Ctrl+K\` komut paleti, \`/tools/jwt\` örnek doğrulama ve 11 rotanın tamamında sıfır yatay taşma ve sıfır konsol/hydration hatası doğrulandı.
- **Düzeltmeler (QA Sonrası):**
  - \`/tools/regex\` içinde SSR/client \`performance.now()\` kaynaklı React #418 hydration uyuşmazlığı \`mounted\` guard ile giderildi.
  - \`/tools/timestamp\` kartlarında CSS \`uppercase\` nedeniyle \`Unix µs\` -> \`UNIX ΜS\` çakışması \`UNIX (µs)\` (lowercase \`µs\`) olarak düzeltildi.
  - \`/tools/encode\`, \`/tools/generators\`, \`/tools/diff\` ve \`/tools/timestamp\` sayfalarında çift \`ByteSerix\` \`<title>\` eki kaldırıldı.
- **Dokümantasyon & Lisans:** Depo köküne \`README.md\` ve MIT \`LICENSE\` eklendi.

- **Canlı Yayın (Vercel — \`byte-serix\`):**
  - Production URL: \`https://byteserix-hub.vercel.app\`
  - Deployment: \`https://byteserix-19utpdjye-byte-serix.vercel.app\` (\`READY\`, 58s, \`iad1\`, 14/14 statik sayfa)
  - Not: Otomatik \`git push\` deploy için GitHub'da Vercel App (\`https://github.com/apps/vercel\`) kurulabilir.

### Alınan Kararlar
- Tüm araçlarda sıfır sunucu iletişimi (\`LOCAL · 0 KB SENT\`) ilkesi korundu.
- Kriptografik işlemler ek kütüphane yerine \`globalThis.crypto\` / \`crypto.subtle\` üzerinden yürütüldü.
- Arayüz metinleri teknik İngilizce, Obsidian HQ ve çalışma notları Türkçe tutuldu.

### Sonraki Adım
- Vercel veya benzeri statik/edge platforma canlı deploy, ardından Faz 2 (PWA/offline, URL \`#hash\` paylaşımı, dosya sürükle-bırak).

---

> [!note] Kayıt Şablonu
> Yeni bir gün veya sürüm eklerken şu kısa biçimi kullan:
> - **Tarih & Başlık / Commit**
> - **Eklenenler / Değişenler**
> - **Düzeltmeler**
> - **Açık Karar veya Sonraki Adım**`;

describe("parseRoadmapMarkdown", () => {
  it("parses the real ByteSerix roadmap with zero warnings and exact counts", () => {
    const parsed = parseRoadmapMarkdown(REAL_BYTESERIX_ROADMAP);
    expect(parsed.warnings).toEqual([]);
    expect(parsed.meta.title).toBe("ByteSerix Hub & DevToolbox — Yol Haritası");
    expect(parsed.meta.tags).toEqual(["byteserix", "devtoolbox", "yol-haritasi"]);
    expect(parsed.meta.updatedAt).toBe("2026-12-21");
    expect(parsed.phases).toHaveLength(3);

    const [f1, f2, f3] = parsed.phases;
    expect(f1.index).toBe("01");
    expect(f1.title).toBe("v1.0 MVP");
    expect(f1.status).toBe("shipped");
    expect(f1.doneCount).toBe(9);
    expect(f1.totalCount).toBe(10);
    expect(f1.progressPercent).toBe(90);
    expect(f1.milestone).toContain("M1 — Tamamlandı");
    expect(f1.summary).toContain("Hedef:");
    expect(f1.items[0].commits).toEqual(["30f90c6"]);
    expect(f1.items[5].commits).toEqual(["afc477e", "41d6ea8"]);
    expect(f1.items[0].line).toBe(25);

    expect(f2.index).toBe("02");
    expect(f2.status).toBe("planned");
    expect(f2.doneCount).toBe(0);
    expect(f2.totalCount).toBe(6);

    expect(f3.index).toBe("03");
    expect(f3.status).toBe("planned");
    expect(f3.doneCount).toBe(0);
    expect(f3.totalCount).toBe(4);
    expect(f3.summary).toContain("ByteSerix Suite");
    expect(f3.summary).not.toContain("[[");
  });

  it("ignores headings and checklists inside fenced code blocks", () => {
    const md = `## Phase 1 — Setup

\`\`\`markdown
## Fake Phase Inside Code
- [x] Fake task (\`deadbee\`)
\`\`\`

- [x] Real task (\`1234567\`)
- [ ] Open task`;

    const parsed = parseRoadmapMarkdown(md);
    expect(parsed.warnings).toEqual([]);
    expect(parsed.phases).toHaveLength(1);
    expect(parsed.phases[0].status).toBe("active");
    expect(parsed.phases[0].doneCount).toBe(1);
    expect(parsed.phases[0].totalCount).toBe(2);
    expect(parsed.phases[0].items[0].commits).toEqual(["1234567"]);
  });

  it("infers shipped status when all tasks are checked even without heading keyword", () => {
    const md = `## Phase 1 — Done Deals\n\n- [x] Task A\n- [X] Task B\n\n## Phase 2 — Build\n\n- [x] Task C\n- [x] Task D`;
    const parsed = parseRoadmapMarkdown(md);
    expect(parsed.phases[0].status).toBe("shipped");
    expect(parsed.phases[1].status).toBe("shipped");
  });
});

describe("parseChangelogMarkdown", () => {
  it("parses the real ByteSerix changelog with zero warnings and all 8 commit SHAs", () => {
    const parsed = parseChangelogMarkdown(REAL_BYTESERIX_CHANGELOG);
    expect(parsed.warnings).toEqual([]);
    expect(parsed.entries).toHaveLength(1);

    const entry = parsed.entries[0];
    expect(entry.date).toBe("2026-12-21");
    expect(entry.title).toBe("v1.0 MVP Tamamlandı");
    expect(entry.sections.map((s) => s.category)).toEqual(["added", "decisions", "notes"]);
    expect(entry.commits).toEqual([
      "30f90c6",
      "083d0be",
      "6508b83",
      "af0f2c5",
      "afc477e",
      "41d6ea8",
      "5d7c4b4",
      "dd99dc7",
    ]);
    expect(entry.sections[1].items).toHaveLength(3);
    expect(entry.sections[2].items).toHaveLength(1);
  });

  it("maps English and Turkish section headings to categories", () => {
    const md = `## 2026-12-20 — Patch Release

### Added
- New flag

### Changed
- Renamed option

### Fixed
- Fixed crash

### Architecture
- Simplified lexer

### Notes
- Follow-up later`;

    const parsed = parseChangelogMarkdown(md);
    expect(parsed.warnings).toEqual([]);
    expect(parsed.entries[0].sections.map((s) => s.category)).toEqual([
      "added",
      "changed",
      "fixed",
      "decisions",
      "notes",
    ]);
  });
});

describe("compileRoadpress", () => {
  it("produces deterministic output and accurate stats", () => {
    const doc = compileRoadpress({
      roadmapMarkdown: REAL_BYTESERIX_ROADMAP,
      changelogMarkdown: REAL_BYTESERIX_CHANGELOG,
      meta: {
        repo: "byteserix/byteserix-hub",
        liveUrl: "https://byteserix-hub.vercel.app",
      },
    });

    expect(doc.schema).toBe("roadpress/v1");
    expect(doc.generatedAt).toBe("2026-12-21T00:00:00Z");
    expect(doc.warnings).toEqual([]);
    expect(doc.meta.repo).toBe("byteserix/byteserix-hub");
    expect(doc.stats).toEqual({
      phaseCount: 3,
      shippedPhases: 1,
      activePhases: 0,
      plannedPhases: 2,
      totalTasks: 20,
      doneTasks: 9,
      openTasks: 11,
      progressPercent: 45,
      changelogEntries: 1,
      commitCount: 8,
    });

    const docRepeat = compileRoadpress({
      roadmapMarkdown: REAL_BYTESERIX_ROADMAP,
      changelogMarkdown: REAL_BYTESERIX_CHANGELOG,
      meta: {
        repo: "byteserix/byteserix-hub",
        liveUrl: "https://byteserix-hub.vercel.app",
      },
    });
    expect(docRepeat).toEqual(doc);
  });
});
