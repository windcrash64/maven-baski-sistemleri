# Concept: the machines stand on a tape measure

Written before any code, 2026-12-07.

## The idea

A print-shop owner thinks about a machine in one number first: how wide it prints. 1,6 m, 3,2 m, a 2500 × 1300 bed. So the whole site is laid out along a measuring tape. Every machine in the catalogue sits on the same yellow tape, at its real print width, from 0 to 5,2 m. Nothing is ranked by "best"; it's ranked by size, which is how the buyer already sorts his options.

## The signature move: the tape

A full-width yellow tape (millimetre ticks, metre figures) runs under the machines.

- **Home:** every machine with a known print width is a mark on one tape, 0–5,2 m. The marks link to the machines. The buyer sees at a glance that most of the range clusters at 1,6 / 1,9 / 3,2 m and that one machine reaches 5,2 m.
- **Family page:** the same tape, only that family's marks, so the family's width range reads before any card.
- **Product page:** the machine's own width is filled on the tape. For flatbeds, the bed is drawn to scale with a standard 122 × 244 cm board laid on it, and the page says in plain words whether the board fits in one piece. That's arithmetic on the catalogue's `printArea`, nothing invented.
- **Compare page:** the comparison lists every machine sorted by width on the tape, with a text filter.

Everything else stays quiet so the tape lands: one condensed typeface (Archivo at its narrowest width), a concrete-grey floor the machine photos stand on, ink-black text, and one colour, tape yellow. The machine photos come from the manufacturer brochures, never generated.

## What it replaces

The December site (ChatGPT/Codex) opened on a Blender "material study" of a curled sheet: the machines were not the hero, three models only, Georgia serif headings, a 3-up card grid. Kept from it: the brochure elevation drawings for AJ-2513 and AJ-1800H, and the vitrin/mağaza application photos from the AJ-1602 UV brochure (all real brochure images), and its rule that a missing value reads differently from a zero.

## Rules carried in

- One catalogue, shared with the Maven site (`catalogue/`, synced by `scripts/sync-catalogue.mjs`).
- `showManufacturerBrand` in `catalogue/config.json` is the single switch for maker names. When off, no page, alt text or source line names a maker; the build fails if one slips through.
- No prices, anywhere. The build greps its own output.
- Turkish first (`/`), English second (`/en/`), same keys in both.
