# ByteSerix Hub & DevToolbox

[Repository](https://github.com/byteserix/byteserix-hub) · [Live App](https://byteserix-hub.vercel.app) · [Website](https://byteserix-roadmap.vercel.app)

## Summary

| Metric | Value |
| :--- | :--- |
| Progress | 45% (9/20 tasks) |
| Phases | 1 shipped · 0 active · 2 planned |
| Changelog Entries | 1 |
| Commits | 8 |

## Phases

### 01 — v1.0 MVP (Shipped, 9/10 · 90%)

Hedef: Güvenilir, hızlı, tamamen test edilmiş 8 temel araç ve tutarlı bir tasarım sistemiyle ilk herkese açık sürüm.

- [x] GitHub deposu (`byteserix/byteserix-hub`) ve ilk iskelet (`30f90c6`)
- [x] Tasarım token'ları ve araç kayıt defteri (`083d0be`)
- [x] Ana kabuk: `Topbar`, `ToolboxSidebar`, `CommandPalette`, `ThemeProvider`, `FavoritesProvider`, `Primitives` (`6508b83`)
- [x] Hub (`/`), Araç Dizini (`/tools`) ve Yol Haritası (`/roadmap`) sayfaları (`6508b83`)
- [x] 8 saf TypeScript araç motoru (`src/lib/tools/*.ts`) ve Vitest birim testleri — 38/38 geçti (`af0f2c5`)
- [x] 8 araç arayüzü (`/tools/<slug>`) (`afc477e`, `41d6ea8`)
- [x] Kalite kapıları ve canlı tarayıcı QA: `typecheck`, `lint`, `test`, `build` (14/14 sayfa) ve QA düzeltmeleri (`5d7c4b4`)
- [x] v1.0 `README.md` ve MIT `LICENSE` (`dd99dc7`)
- [x] Canlı deploy (`https://byteserix-hub.vercel.app`, Vercel `byte-serix`)
- [ ] İlk lansman paylaşımı (build-in-public)

> **Milestone:** M1 — Tamamlandı: Tüm 8 araç `LOCAL · 0 KB SENT` garantisiyle doğrulandı, 38/38 birim test ve tarayıcı denetiminden geçti.

### 02 — UX & Power Features (Planned, 0/6 · 0%)

Hedef: Günlük tekrar kullanım hızını artıran çevrimdışı ve güç kullanıcı özellikleri.

- [ ] PWA / offline çalışma desteği (uçakta veya izole ağda erişim)
- [ ] Araç bazlı klavye kısayolları ve son kullanılan girdilerin opsiyonel yerel geçmişi (`localStorage`)
- [ ] URL fragment (`#...`) tabanlı yerel paylaşım (sunucuya veri gitmeden durum aktarımı)
- [ ] Dosya sürükle-bırak (JSON/YAML/TOML/Diff için) ve tek tık indirme
- [ ] Yeni araç adayları: SQL Formatter, Color Contrast / Token Checker, CIDR / IP Calculator, Markdown Table Builder
- [ ] Otomatik GitHub Actions CI hattı (PR'larda lint/test/typecheck)

> **Milestone:** M2: Offline çalışan, dosya girdi/çıktısı destekleyen v1.5 sürümü.

### 03 — Ekosistem & ByteSerix Suite Entegrasyonu (Planned, 0/4 · 0%)

Hedef: DevToolbox'ı ByteSerix Suite araçlarıyla aynı tasarım dili ve tek merkez altında buluşturmak.

- [ ] Hub katalogunun yeni açık kaynak ByteSerix araçlarıyla genişletilmesi
- [ ] Obsidian -> Public Roadmap & Changelog üreticisinin `/roadmap` sayfasını beslemesi
- [ ] Ortak tasarım token paketinin (Drafting Paper / Carbon Bench) projeler arası paylaşılması
- [ ] CLI / masaüstü eşlenik sürümlerin (gerekirse Tauri veya hafif CLI) değerlendirilmesi

> **Milestone:** M3: Birden fazla bağımsız aracın tek bir tutarlı mühendislik ekosistemi olarak yayınlanması.

## Latest Changelog — 2026-12-21: v1.0 MVP Tamamlandı

### Tamamlananlar (Added)

- **8 Atomic Commit & GitHub Push (`main`):** `https://github.com/byteserix/byteserix-hub`
- `30f90c6` — `chore: scaffold byteserix-hub with Next.js, TypeScript, Tailwind, and Vitest`
- `083d0be` — `feat(core): define ByteSerix design tokens and DevToolbox registry`
- `6508b83` — `feat(hub): implement ByteSerix design system, hub pages, workbench shell, and Ctrl+K palette`
- `af0f2c5` — `feat(engines): add pure client-side engines and Vitest suites for all 8 DevToolbox tools`
- `afc477e` — `feat(tools): add UI for Format Converter, JWT Inspector, Regex Tester, and Cron Builder`
- `41d6ea8` — `feat(tools): add UI for Encoder, Generators, Text/JSON Diff, and Timestamp Converter`
- `5d7c4b4` — `fix(tools): resolve RegexTool hydration mismatch, Timestamp microsecond label, and duplicate page titles`
- `dd99dc7` — `docs: add README and MIT license for ByteSerix Hub`
- **Doğrulama Kapıları:**
- `pnpm typecheck` (`tsc --noEmit`): 0 hata
- `pnpm lint` (`eslint`): 0 hata, 0 uyarı
- `pnpm test` (`vitest run`): **8/8 dosya, 38/38 test geçti**
- `pnpm build` (`next build`): **14/14 statik sayfa** üretildi
- Canlı Tarayıcı QA (`http://localhost:3000`): Light (*Drafting Paper*) & Dark (*Carbon Bench*) temaları, `Ctrl+K` komut paleti, `/tools/jwt` örnek doğrulama ve 11 rotanın tamamında sıfır yatay taşma ve sıfır konsol/hydration hatası doğrulandı.
- **Düzeltmeler (QA Sonrası):**
- `/tools/regex` içinde SSR/client `performance.now()` kaynaklı React #418 hydration uyuşmazlığı `mounted` guard ile giderildi.
- `/tools/timestamp` kartlarında CSS `uppercase` nedeniyle `Unix µs` -> `UNIX ΜS` çakışması `UNIX (µs)` (lowercase `µs`) olarak düzeltildi.
- `/tools/encode`, `/tools/generators`, `/tools/diff` ve `/tools/timestamp` sayfalarında çift `ByteSerix` `<title>` eki kaldırıldı.
- **Dokümantasyon & Lisans:** Depo köküne `README.md` ve MIT `LICENSE` eklendi.
- **Canlı Yayın (Vercel — `byte-serix`):**
- Production URL: `https://byteserix-hub.vercel.app`
- Deployment: `https://byteserix-19utpdjye-byte-serix.vercel.app` (`READY`, 58s, `iad1`, 14/14 statik sayfa)
- Not: Otomatik `git push` deploy için GitHub'da Vercel App (`https://github.com/apps/vercel`) kurulabilir.

### Alınan Kararlar (Decisions)

- Tüm araçlarda sıfır sunucu iletişimi (`LOCAL · 0 KB SENT`) ilkesi korundu.
- Kriptografik işlemler ek kütüphane yerine `globalThis.crypto` / `crypto.subtle` üzerinden yürütüldü.
- Arayüz metinleri teknik İngilizce, Obsidian HQ ve çalışma notları Türkçe tutuldu.

### Sonraki Adım (Notes)

- Vercel veya benzeri statik/edge platforma canlı deploy, ardından Faz 2 (PWA/offline, URL `#hash` paylaşımı, dosya sürükle-bırak).

## Commits

- [`30f90c6`](https://github.com/byteserix/byteserix-hub/commit/30f90c6)
- [`083d0be`](https://github.com/byteserix/byteserix-hub/commit/083d0be)
- [`6508b83`](https://github.com/byteserix/byteserix-hub/commit/6508b83)
- [`af0f2c5`](https://github.com/byteserix/byteserix-hub/commit/af0f2c5)
- [`afc477e`](https://github.com/byteserix/byteserix-hub/commit/afc477e)
- [`41d6ea8`](https://github.com/byteserix/byteserix-hub/commit/41d6ea8)
- [`5d7c4b4`](https://github.com/byteserix/byteserix-hub/commit/5d7c4b4)
- [`dd99dc7`](https://github.com/byteserix/byteserix-hub/commit/dd99dc7)

---
_Generated by RoadPress (roadpress/v1) on 2026-12-21._
