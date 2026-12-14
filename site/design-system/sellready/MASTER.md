# SellReady site: design system (MASTER)

Made with the ui-ux-pro-max rules. Pages may override this in `pages/<page>.md`.

## Pattern
One-page marketing tool: header (logo, nav, Star on GitHub) -> hero with one primary action -> what you get -> the generator (form, then two ways to run it) -> use it in your own AI (tabs) -> prompts to try -> truth promise -> WhatsApp help -> footer.

## Style
Warm editorial minimal. Flat surfaces, 1px borders, soft shadow only on the generator card. Radius 14px cards, 10px inputs, 999px pills. One primary action per section.

## Colour tokens (light / dark)
| Token | Light | Dark |
|---|---|---|
| bg | #FAF8F3 | #0E1411 |
| surface | #FFFFFF | #151D19 |
| surface-2 | #F2EFE7 | #1C2621 |
| text | #17201B | #EAF0EC |
| muted | #4E5A53 | #A7B4AC |
| border | #DDD8CC | #2C3A33 |
| primary | #0A6B4B | #46C995 |
| on-primary | #FFFFFF | #052117 |
| primary-soft | #E3F1EA | #173528 |
| accent (decoration, dark text on it) | #E8A317 | #F2B84B |
| error | #B42318 | #F97066 |
| focus | #1D4ED8 | #7FB3FF |

All text pairs checked at 4.5:1 or better (see scripts/contrast check in the build notes).

## Type
Headings: Bricolage Grotesque Variable (self-hosted, font-display swap), 600-800. Body: system UI stack, 16px/1.6. Scale 13/14/16/18/22/28/40/56 (fluid with clamp for h1/h2).

## Spacing
4/8 scale; sections 72-112px vertical on desktop, 56px on mobile. Container max 1120px, text blocks max 68ch.

## Motion
Subtle. 150ms ease-out for hover/press, 220ms for tab panels. transform/opacity only. All motion off under prefers-reduced-motion.

## Anti-patterns
- No emoji as icons (inline SVG sprite, Lucide-style 2px strokes).
- No placeholder-only labels, no colour-only meaning.
- No API key ever sent anywhere except the chosen AI company.
- No invented results, reviews or numbers in site copy.
- No heavy hero images or third-party scripts.
