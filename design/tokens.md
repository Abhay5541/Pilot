> Note: these are the OLD dark-theme starting values. The brief now asks for a light-first design. The /redesign workflow should replace them with a new light token set plus a dim variant.

# Design tokens

| Token | Value | Use |
|---|---|---|
| bg | #14100E | page background |
| surface | #211A17 | cards, bars |
| line | #3A2E27 | borders, dividers |
| ink | #F5EDE3 | main text |
| muted | #B9AA9A | secondary text |
| gold | #F2B544 | primary buttons, token, highlights (text on gold is bg colour) |
| ok | #3DBA6B | ready, success |
| danger | #E5584B | errors, sold out |

Fonts: Oswald (500/700) for headings, tokens and amounts; Inter (400/600/700) for body.
Shapes: cards 16px radius, buttons 12-14px, pills fully round, minimum touch size 44px, primary button height 52px.
Ticket (token) card: gold background, 20px radius, two notch circles at the dashed tear line, barcode below. Turns green when order is Ready.

## Tailwind v4 (src/app/globals.css)
```css
@import "tailwindcss";
@theme {
  --color-bg: #14100E;
  --color-surface: #211A17;
  --color-line: #3A2E27;
  --color-ink: #F5EDE3;
  --color-muted: #B9AA9A;
  --color-gold: #F2B544;
  --color-ok: #3DBA6B;
  --color-danger: #E5584B;
  --font-display: var(--font-oswald);
  --font-body: var(--font-inter);
}
```
Load both fonts with next/font/google in src/app/layout.tsx. If the project uses Tailwind v3, put the same values in tailwind.config.ts instead.
