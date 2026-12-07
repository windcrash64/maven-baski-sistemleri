# Baskı Sistemleri: design direction (Phase 1–2)

2026-12-07. Inspiration: `baski-sistemleri-inspiration.md` (validator GREEN, 5 refs, 3 cross-industry). Forbidden-cousins check: GREEN.

## The four commitments

1. **Canvas: shop-floor concrete `#E6E3DC`.** Machine photos stand directly on it with no cards, so the product supplies the colour (Ref 1, Durst). Ink `#14130F`. One accent only: tape yellow `#FFCC00`, always with ink on it, never as text on the light floor. Dark ground (`#14130F`) only for the footer and the board-fit plan.
2. **Type: Archivo, one variable file, used at its extremes.** Display = `wdth 62, wght 800` (extra-condensed black) for model codes and print widths set huge, so numbers are the objects on the page (Ref 3, Teenage Engineering). Body = Archivo `wdth 100, wght 400`, 18–19 px. IBM Plex Mono 400 only for tape figures and spec values. Why Archivo and not a new face: it is already self-hosted with complete Turkish coverage (cmap-verified in `00-SPEC.md` §2.1), and the width axis lets one file do both jobs. The Maven company site uses Archivo at `wdth 82–88, wght 600`, so the extra-condensed black setting keeps the two brands apart.
3. **Signature move: the measuring tape the machines stand on** (catalogue F1 Big Number + C6 hairline rhythm, remixed through Ref 4 Vitsœ's "explain it in the buyer's measurement"). A full-bleed yellow tape, 0 to 5,2 m, with millimetre-style ticks. Every machine with a known print width is placed on it at true scale. Product pages fill their own width and, for flatbeds, draw the bed to scale under a standard 122 × 244 cm board. If a user saw this page with no logo, they would recognise it because the yellow tape with machines placed on it by width is on every page.
4. **Banned for this project:**
   - the Velkina kit (Sora + serif italic kicker + mono eyebrow + paper bg)
   - 3-up feature card grid as the main layout (the December site used one; families are rows here)
   - numbers as 14 px subheads (widths are set at display size)
   - purple/blue gradients, glassmorphism, colored card borders or glows
   - Inter / Roboto / Space Grotesk / Sora / Georgia as display
   - hero = headline + paragraph + two buttons and nothing else (the hero carries the tape and real machines)
   - AI-generated or "material study" imagery as the hero; product images come only from the brochures

## Phase 2: the 36 moves

| Move | Verdict |
|---|---|
| A1 Tripled headline | REJECTED: the tape is the hero device; a stacked headline would compete |
| A2 Pull-quote hero | REJECTED: no quotes from customers exist; inventing one is banned |
| A3 Display serif 200pt w100 | REJECTED: condensed grotesk carries the industrial register |
| A4 Live type specimen | N/A: not a type product |
| A5 Numeric tagline | USED: the hero line is a question in metres ("Kaç metre basıyorsunuz?") |
| B1 Warm cream + terracotta | REJECTED: sibling-kit risk; concrete grey instead |
| B2 Near-black radial glow | REJECTED: glows banned |
| B3 Section-shift canvas | USED: concrete floor → ink plan section (board-fit) → concrete → ink footer |
| B4 Photographic full-bleed | REJECTED: brochure photos are too small for full-bleed |
| B5 Single-image fold | REJECTED: the range is the point, not one machine |
| B6 Off-white + mid-tone panel | REJECTED: one accent (yellow) only |
| C1 Single column alternating grids | USED: family rows (single column) alternate with the photo strip of each family |
| C2 Thread flow with pull-quotes | N/A: catalogue, not narrative |
| C3 Asymmetric two-up alternating | USED: product hero is photo-left wide / numbers-right |
| C4 Modular product grid | USED: family pages list machines as a modular grid of photos standing on hairlines, no card chrome |
| C5 Six-column editorial grid | REJECTED: spec data needs a plain table rhythm |
| C6 Hairline rules between blocks | USED: every spec row and family row separated by 1px rules |
| D1 Logo-less client wall | N/A: no client references available |
| D2 Lifestyle over product | REJECTED: product is the hero by brief |
| D3 Blend-mode label over image | REJECTED: labels must stay legible on brochure photos |
| D4 Period-archival visuals | N/A |
| E1 Smooth-scroll parallax | REJECTED: motion would fight measurement |
| E2 Pinned horizontal scroll | REJECTED: hurts mobile scanning of the tape |
| E3 Editorial easing | USED: the only motion (tape marks and link underlines) uses cubic-bezier(0.22,1,0.36,1), ≤200 ms, off under reduced motion |
| E4 Pulse ripple | REJECTED |
| E5 Loop reel | N/A: no video material |
| E6 Drag affordance | REJECTED |
| F1 Big Number | USED: print width set at display size on every machine (e.g. "3,20 m") |
| F2 Number in sentence | USED: board-fit sentence ("122 × 244 cm levha tek parça sığar") |
| F3 Before/after pair | REJECTED |
| F4 Stats as fake UI | REJECTED: fake UI is banned |
| G1 Real product UI as hero | N/A: hardware; the real machine photo stands in |
| G2 Animated walkthrough | N/A |
| G3 Shader hero | REJECTED |
| G4 Command palette | REJECTED |
| G5 Mascot | REJECTED |
| H1 Inline nav with product names | USED: families listed inline by name |
| H2 Numbered section pagination | REJECTED |
| H3 Mono eyebrow small caps | REJECTED: part of the banned kit; mono is kept to numbers only |
| H4 Sticky in-page TOC | REJECTED: product pages are short enough |

USED: A5, B3, C1, C3, C4, C6, E3, F1, F2, H1 (10, across A/B/C/E/F/H).

## Swap-test answer

Yes, distinguishable in a 2-second glance: the yellow tape measure with the machine standing on it at scale, and the width histogram under it. check-creativity.js on dist/index.html: P0 0, P1 0, P2 0. Full answer: docs/audits/2026-12-07/swap-test-home.md
