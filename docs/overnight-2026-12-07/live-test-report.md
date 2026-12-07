# Live test report: Baskı Sistemleri (2026-12-07)

Five loops, ending on a full pass with no P0 or P1. Concept, type and structure unchanged; every fix is a defect fix or a display-formatting fix.

**Result:** axe 52 violation nodes → 0 (8 pages × 360/1440). Lighthouse mobile accessibility on home 96 → 100. Flow suite 35/41 → 46/46 (the suite grew from 41 to 46 checks as the tape changed). Crawl: 0 console errors, 0 failed requests, 0 broken anchors, 0 horizontal overflow, 0 sub-44 px standalone tap targets, in both brand modes.

## How it was tested

Harness in `scripts/live-test/`, Playwright Chromium 1255 + axe-core 4.x:

- `node build.mjs` and `SHOW_BRAND=0 node build.mjs` both exit 0 with the price, maker-name and TR/EN parity guards passing; with the brand hidden, a grep of `dist/` finds 0 maker names.
- `server.mjs` serves `dist/` the way `vercel.json` does: trailing-slash redirects, and `404.html` with status 404.
- `crawl.mjs` starts at `/` and `/en/`, follows every internal link (172 pages plus the 404) and loads every page at 360, 768 and 1440 px. It checks status, console errors, failed requests, horizontal overflow, tap targets (standalone controls ≥ 44 px tall and ≥ 24 px wide; links inside a sentence are exempt under WCAG 2.5.8), missing `alt`, `lang` per locale, uppercase text-transform, duplicate titles, and whether each target id exists for every `#anchor` link. It asserts every quote ("Teklif") href without following it: `/teklif-al/` or `/en/request-a-quote/` with `model=` set to the page's own id (144 links). It also checks the language-switch round trip on every page.
- `flows.mjs` runs:
  - nav and the language switch on product and compare pages
  - the tape: hover, Tab and Enter, and clicks on both the home and family tapes
  - the compare filter in TR and EN: text, family, empty state, reset, URL params, and Turkish/Latin casing
  - 404 in TR and EN
  - a Tab-through `:focus-visible` audit on 10 pages at 1440 and 360
  - axe (WCAG 2.0/2.1/2.2 AA + best-practice) on home, a family, a product and compare in both languages at 1440 and 360
  - screenshots
- `meta.mjs` checks the OG images, icons and manifest; `lh.sh` runs Lighthouse mobile on home and AJ-2513 UV.
- Turkish casing: the CSS uses no `text-transform: uppercase`, so no label depends on the browser's İ/ı handling. The crawl found 0 uppercased elements.

## Loop 1: baseline (commit a55d9fb)

| Sev | Finding | Where |
|---|---|---|
| P1 | Horizontal overflow of 53–187 px: speed rows with no m²/h value printed the sheet's raw English line ("720x900dpi (Finish Printing an A2 sheet in 10 mins)") with `nowrap`, in English on the Turkish page too | A-6090 UV and AJ-9060X3 UV, 360, TR + EN |
| P1 | Tape stems were 22 px links that overlapped: the 0,30 and 0,33 m stems sit 7 px apart at 1440 and 2 px apart at 360. axe `target-size` (serious): 3 nodes at 1440, 13 at 360. The counts "3" and "1" collided ("31") | home, TR + EN, all widths |
| P1 | Compare search fails for Latin capitals on the TR page: "RICOH", "VINIL" and "vınıl" returned 0 machines, because `tr-TR` lowercases I to ı | /karsilastir/ |
| P1 | axe `label-content-name-mismatch` (serious): the language link's accessible name "English" doesn't contain its visible text "EN" | every page |
| P1 | Links under 24 px tall: by-width model links (19 px), board-fit model links (18 px), hero caption link (18 px) | home, all widths |
| P2 | Links 27–36 px tall: language box (36), breadcrumbs (32), family-card model names (30), compare model names (27), width figures (28 at 768) | site-wide |
| P2 | axe `aria-allowed-role`: `figure role="group"` on the tape | home |
| P2 | No OG image, no web manifest, only an SVG favicon (known) | every page |
| P2 | Print-area rows quoted the sheet's label: “"Printing Width" satırında 3200*2000mm yazıyor, yani baskı alanı 3200 x 2000 mm” | FG3220PRO, IF1313MAX, IF2513MAX, MF-9060E, A-6090 UV |
| P2 | "AJ-9060X4 UV" twice in the by-width and board lists and as a duplicate page title, with nothing to tell the two apart | home, both product pages |
| P2 | "Same family" list in catalogue order (1,90 → 1,30 → 3,20 m), not by width like the rest of the site | product pages |
| P2 | Lighthouse `unsized-images`: plate and application photos had no width/height | AJ-2513 UV and the other plate pages |
| P2 | Lighthouse `hreflang`: relative `href` | every page |
| P2 | Repeated spec labels in the value ("Renkler: C, M, Y…" under "Renkler") and `x` instead of `×` | product pages |

Passed in loop 1: all 172 pages return 200 in both locales; 0 console errors; 0 failed requests; all 604 anchors resolve; all 144 quote hrefs are correct; the language switch round-trips on every page; the focus ring is present on 466/466 Tab stops; 404 returns status 404.

## Fixes (loops 1 → 2)

- **Tape:** the stems are now a drawing (`aria-hidden`) with a separate layer of link slots over them. Each slot runs from the midpoint to its neighbour, so slots never overlap. Widths closer than 160 mm share one slot ("1,80 m: 3 makine; 1,90 m: 15 makine; 2,00 m: 3 makine"), which keeps every slot ≥ 24 px at 64rem and wider. Hover or keyboard focus tints the slot and shows its label under the tape. Below 64rem the slots are hidden: close widths sit only a few pixels apart there, and the by-width list directly under the tape holds the same links. The legend no longer says "tap a line"; it says the machines for each width are in the list below. Crowded count labels are staggered. The tape, its proportions and the stems look the same as before.
- **Compare search:** `fold()` lowercases, maps ı→i and strips diacritics on both the query and the row, so "RICOH", "VINIL", "vınıl", "baski" and "KAĞIT" all match.
- **Speed rows without m²/h:** the mode shows the resolution, the value shows "A2 sayfa 10 dk" / "A2 sheet 10 min", and anything unparsed shows "—". Raw English text no longer reaches TR pages.
- **Spec display** (`specText`, display only; the catalogue is unchanged):
  - "Printing Width" print-area rows show "3200 × 2000 mm"
  - when the value opens with its own label (followed by ":" or a number), the label is dropped
  - `x` between numbers becomes `×`
- Language link: `aria-label="EN, English"` / `"TR, Türkçe"`. The tape figure lost its `role`.
- Tap targets: breadcrumbs, family link, width figures, caption link, compare and card model names, by-width and board model links are now `inline-flex` with a 44 px minimum height. The language box is 44 px. A non-breaking space keeps each "·" separator on the line of its model name.
- When two catalogue entries share a model name, lists and titles add the variant ("AJ-9060X4 UV · 4 kafa, Pr kafalı liste"). "Same family" is sorted by width.
- Plate and application images get width/height from their WebP headers. `compare.js` gets a content hash like `styles.css`. `vercel.json` caches fonts and the hashed CSS/JS for a year and images for a week.
- **OG, favicon set, manifest:** `site.json` holds the name (and the domain, once decided). `scripts/brand-assets.mjs` draws `og.png` and `og-en.png` (1200×630, Archivo wdth 62, the yellow tape with one stem per catalogue width, "65 makine, baskı enine göre: 0,30 m – 5,20 m"), plus `favicon.ico` (16+32), `apple-touch-icon.png` (180) and `icon-192`/`icon-512`. `build.mjs` writes `site.webmanifest` and the OG/Twitter tags from the same `site.json`. Hreflang (with `x-default`) and `og:url` are absolute when an origin is known, and left out locally rather than written as relative URLs.

## Loop 2

- One new P1, found with the brand hidden: on product pages the family link stands alone (no "· Üretici: X" after it), so the sentence-link exemption no longer applied and it was 18 px tall on all 144 product pages. Fixed by giving it the same 44 px rule.
- axe went from 52 nodes to 16: the first `aria-label` ("English (EN)") still failed, because axe wants the visible text at the start of the name. Changed to "EN, English" and confirmed in an isolated axe run (0).
- Remaining tap-target flags were 38–44 × 44 px controls ("Marka", "Home"). My first pass used a strict 44×44 rule; the final rule is ≥ 44 tall and ≥ 24 wide.

## Loops 3–5

- Loop 3 had 0 findings in both brand modes. Loop 4 confirmed the label-stripping change, but the 768 screenshot showed it had made "Makine ölçüleri (U x G x Y) …" read "(U x G x Y) …". I narrowed the rule (no stripping before "(") and ran loop 5.
- Loop 5 (final), brand shown and hidden:
  - `crawl.mjs`: `{}` (no findings) on 172 pages × 3 widths in both modes; OG on 172/172, manifest on 172/172; no title repeats beyond the TR/EN pair
  - `flows.mjs`: 46/46 in both modes, with axe at 0
  - `meta.mjs`: 12/12
  - build guards pass, and 0 maker names in `dist/` with the brand hidden

## Lighthouse (mobile, 3 runs each, median)

| Page | Before (a55d9fb) perf / a11y / BP / SEO | After perf / a11y / BP / SEO |
|---|---|---|
| Home | 100 / 96 / 100 / 54 | 100 / 100 / 100 / 63 |
| AJ-2513 UV | 100 / 100 / 100 / 54 | 100 / 100 / 100 / 63 |

- LCP is 1,8 s (home) and 1,7 s (product), CLS 0, before and after.
- One run in three on this machine reported TBT of 1,5–1,9 s with 2,1 s of "Other" main-thread time. That happened on both the old and the new build, including pages with no script, so I treat it as measurement noise.
- The only remaining SEO failure is `is-crawlable`: the pages carry `noindex`, deliberately, until name and domain are decided. `hreflang` now passes wherever an origin is known.
- `cache-insight` is local only, because the test server sends no cache headers. The headers are in `vercel.json`.

## Left open (P2, not fixed)

- `/en/...` addresses that don't exist show the Turkish 404 page, which links to the English compare page. Vercel serves one `404.html`; a per-locale 404 would need a rewrite rule.
- The hover label under the tape briefly covers the first line of the legend.
- The home hero photo is about 56 KiB larger than needed at 360 px (no responsive `srcset`). Render-blocking CSS costs about 110 ms.
- Brochure photos still show maker logos with the brand switch off (known, needs retouched or the client's own photos).
- The by-width index also lists side equipment (heat press, powder shaker at 0,60 m) and the GK-3225 cutting table (3,20 m). That follows from the measure rule (work area when there is no print width); whether they belong on a print-width index is a content call.

## Catalogue source-data issues (fix in the shared catalogue, then re-sync)

Display formatting hides some of these on this site. They should still be fixed at the source so the Maven site gets the same correction.

1. `printArea.text` quotes the sheet label instead of stating the value: `fg3220pro`, `if1313max`, `if2513max`, `mf-9060e` (“"Printing Width" satırında 3200*2000mm yazıyor…”) and `a-6090-uv` (“(tabloda "Printing Width" satırı)”).
2. Speed rows with `value: null` and English-only `raw`: `a-6090-uv` (two rows, mode text says "(hız satırındaki ilk/ikinci sütun)"), `aj-9060x3-uv`, `aj-9060x4-uv`, `aj-9060x4-uv-pr` ("Finish printing an A2 sheet in 3 mins"). A structured `{sheet: "A2", minutes: 3}` would be cleaner.
3. Two entries named "AJ-9060X4 UV" (`aj-9060x4-uv`, `aj-9060x4-uv-pr`). The second one's variant, "4 kafa, Pr kafalı liste" / "list with a Pr head", doesn't say what Pr is.
4. `aj-1301tx` `printWidth.text` quotes an English table title ("1.3m single I3200 Print Heads Speed") inside Turkish text.
5. Spec text that repeats its own label ("Renkler: …", "Güç kaynağı …", "Dosya biçimleri: …" under "Dosya formatları"), mixed number styles ("1.800 mm" vs "1800 mm"), and `x`/`*` used as the multiplication sign.
6. Side-equipment model names are English on TR pages ("Double-station Electric Heat Press Machine", "New DTF Powder Shaker").
7. `808-dtf-max`, `a2-dtf-max`, `a3-dtf-max` and `a301dtf` store `printArea` as "≤ 800 mm" (a width, not an area). The tape uses `printWidth` for these, so no visible effect.

## Screenshots (final set, loop 5)

Kept to 22 in `docs/overnight-2026-12-07/`: 3 before-live, and 19 from loop 5:

- home in TR at 1440/768/360 and in EN at 1440/360
- UV flatbed family at 1440/360, EN textile family at 1440
- AJ-2513 UV at 1440/768/360
- A-6090 UV (EN, 360): the fixed speed rows
- AJ-3204PF (sparse, 360)
- FG3220PRO with the brand hidden (1440)
- compare at 1440/360, plus the empty state at 360
- 404 at 360
- tape hover at 1440

The OG images are in `public/`.

## Log

| Time | Step | Evidence |
|---|---|---|
| 11:05 | Loop 1 baseline | crawl 172 pages × 3 widths; flows 35/41; axe 52 nodes; Lighthouse a11y on home 96 |
| 11:55 | Loop 2 after fixes | flows 45/46 (axe: aria-label wording) → 46/46 after "EN, English"; brand-hidden crawl found the 18 px family link |
| 12:10 | Loop 5 final | crawl `{}` in both modes; flows 46/46 in both modes; meta 12/12; Lighthouse 100/100/100/63 medians |

## Layout pass (2026-12-07, evening)

The owner asked for better phone layouts ("slidable areas, 2x2 or 3x3"). Research (`atlas/30-knowledge/research/2026-12-07-mobile-card-layouts.md`) says long sets must not be one-card rails, tall or paged horizontal grids are untested and hijack vertical scroll, so only short sets became rails.

| Collection | Phone 360-430 | Tablet 768 | Desktop 1280-1440 |
|---|---|---|---|
| Machine families (11 + Compare tile) | 2-col grid, name, "13 model / 0,90-3,20 m", one picture, no description | 3 cols with description | 4 cols with description |
| Sheet-fit diagrams (4 bed sizes in the data) | scroll-snap rail, card 80vw, "1 / 4" counter | rail, 2.3 cards, arrows | rail with 3.3 cards to 1199 px, static 4-col grid from 1200 px |
| Width ladder | vertical, figure and models on one line, bar as the rule above each row | as before | as before |
| Product page, same family | rail, card 72vw, 7 nearest widths + "whole family" tile | rail, arrows | static 4-up, 2 rows |

Measured (Playwright, 390 px, full page): home 9 178 px before, 6 013 px after (-35 %); product page AJ-2513 UV 5 882 -> 5 525 px. 1440 px home 7 157 -> 5 929 px. The target of "about half" was not reached: the width ladder is 2 180 px of the 6 013 because each model link is a 44 px tap target and some widths have 12-14 models. Shrinking those targets would break the 44 px rule, hiding models behind a toggle changes the content, so both were left alone.

Checks, all against a local server with non-127.0.0.1 requests aborted:

- `node build.mjs` exit 0, also with `SHOW_BRAND=0` (guards: no prices, no maker names).
- Crawl of 172 pages at 360/768/1440 (existing `scripts/live-test/crawl.mjs`): findings `{}` (no overflow, no tap target under 44 px, no console error).
- Rail test (5 widths x 3 pages, 92 assertions, 0 failures): region + aria-label on every rail, `scroll-snap-type: x mandatory`, align start, next card cut off on phone, arrows hidden on phone and 44 x 44 from 768, every link in a rail brings its whole card into view on focus, next arrow advances and updates the counter, static grid at the desktop breakpoint, no horizontal overflow.
- Reduced motion: the arrow jumps instead of animating. No JS: rails still scroll, counter and arrows stay hidden.
- axe-core (wcag2a/aa, wcag22aa, best-practice) on TR home, EN home and one TR product page at 360/390/768/1280/1440: 0 violations.
- Lighthouse mobile on home, 3 runs: performance 99-100, accessibility 100, best practices 100, SEO 63 (capped by the deliberate preview `noindex`), CLS 0, LCP 1.9-2.0 s.

Found in testing: a 0.5 px rounding difference made the focus handler fire on an already visible card, and mandatory snap then threw the rail back one card. Fixed with a 2 px tolerance in `src/rail.js`.

Screenshots: `docs/overnight-2026-12-07/layout-2026-12-07/` (TR home and product at 390 and 1440, EN home at 390 and 1440).

Not done: plan drawings keep their common scale, so small beds leave empty space under the drawing; the by-width list still shows `·` separators when it wraps at 768 px; no tablet screenshots were saved.
