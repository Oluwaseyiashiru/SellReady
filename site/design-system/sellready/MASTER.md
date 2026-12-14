# SellReady site: design system (MASTER)

Made with the ui-ux-pro-max rules. Pages may override this in `pages/<page>.md`.

## Pattern
One-page marketing tool: header (logo, nav, Star on GitHub) -> hero with one primary action -> what you get -> the generator (form, then two ways to run it) -> use it in your own AI (tabs) -> prompts to try -> truth promise -> WhatsApp help -> footer.

## Style
Business Play Ltd brand (also used by BusinessSense): red, white and black. Clean, bold and flat: white ground, black text, brand red for actions and key marks, 1px grey borders, soft shadow only on the generator card. The Business Play "B" mark is the logo and favicon; the red "businessplay LTD" wordmark sits in the footer. One primary action per section.

## Colour tokens (light / dark)
| Token | Light | Dark |
|---|---|---|
| bg | #FFFFFF | #0B0B0B |
| surface | #FFFFFF | #141414 |
| surface-2 | #F6F6F6 | #1C1C1C |
| text | #0B0B0B | #F2F2F2 |
| muted | #5A5A5A | #B0B0B0 |
| border | #E2E2E2 | #2E2E2E |
| primary (brand red, fills) | #E40404 | #E40404 |
| primary-hover | #C40303 | #C40303 |
| primary-ink (red used as text) | #C40303 | #FF5A52 |
| on-primary | #FFFFFF | #FFFFFF |
| primary-soft | #FDECEC | #2A1212 |
| error | #B42318 | #FF8A80 |
| focus | #1D4ED8 | #7FB3FF |
| WhatsApp button | #0B7A43 | #0B7A43 |

Brand red #E40404 is sampled from the Business Play logo files. White on brand red is 4.86:1, so red fills carry white text; red as text uses primary-ink (6.3:1 or better). All text pairs checked at 4.5:1 or better.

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
