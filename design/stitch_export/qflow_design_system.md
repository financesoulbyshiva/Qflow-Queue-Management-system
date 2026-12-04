---
name: "QFLOW Editorial SaaS Design System"
description: "An editorial, high-craft SaaS design system for QFLOW Smart Queue Management Platform, built on forest green, warm ivory, charcoal, sage, and crisp typographic hierarchy."
---

## Overview

QFLOW is a commercial-grade Smart Queue Management Platform for small clinics, hospitals, temples, darshan counters, and public service centres. The design system pairs **editorial clarity** with **high-density operational precision**. Generous warm ivory whitespace (`#FAF8F5`), crisp 1px warm-grey borders, and deep forest green (`#183B2B`) anchors create a calm, trustworthy environment for both hurried staff and elderly or first-time visitors.

Every layout avoids decorative clutter, neon accents, purple/blue gradients, and heavy shadows. Information hierarchy is driven by strong typography (**Manrope** for headings, **Inter** for body copy, and **Geist Mono** for token numbers, timestamps, and technical codes) and restrained tonal surface steps.

## Colors

The palette is anchored in **Forest Green** (`#183B2B`) for primary actions and brand authority, **Warm Ivory** (`#FAF8F5`) and **Cream** (`#F3EFEA`) for calm editorial surfaces, **Charcoal** (`#181C19`) for high-contrast ink, and **Sage** (`#6A8D73`) for subtle secondary accents and queue-flow indicators.

- **Primary (`#183B2B`):** Primary CTAs, active navigation states, and focal token headers.
- **Secondary (`#6A8D73`):** Calm sage accents, secondary indicators, and FlowSense intelligence highlights.
- **Surfaces (`#FAF8F5`, `#F3EFEA`, `#FFFFFF`):** Tonal layering from ivory canvas to cream secondary panels and pure white elevated cards.
- **Semantic Status:** Reserved strictly for queue states (`Waiting`, `Called`, `Serving`, `Completed`, `Priority`, `Offline`).

```yaml
colors:
  primary: "#183B2B"
  on-primary: "#FFFFFF"
  primary-container: "#D2FAE2"
  on-primary-container: "#002113"
  secondary: "#6A8D73"
  on-secondary: "#181C19"
  secondary-container: "#E3ECE5"
  on-secondary-container: "#163722"
  surface: "#FAF8F5"
  on-surface: "#181C19"
  surface-container-lowest: "#FFFFFF"
  surface-container-low: "#F3EFEA"
  surface-container: "#ECE7E0"
  surface-container-high: "#E4DED6"
  on-surface-variant: "#444844"
  outline: "#747874"
  outline-variant: "#DDD7CE"
  success: "#15803D"
  on-success: "#FFFFFF"
  success-container: "#DCFCE7"
  on-success-container: "#003916"
  warning: "#B45309"
  on-warning: "#FFFFFF"
  warning-container: "#FEF3C7"
  on-warning-container: "#532200"
  error: "#B91C1C"
  on-error: "#FFFFFF"
  error-container: "#FEE2E2"
  on-error-container: "#690005"
  info: "#1E40AF"
  on-info: "#FFFFFF"
  info-container: "#DBEAFE"
  on-info-container: "#1E3A8A"
```

## Typography

Three Google Fonts establish clear semantic separation:
- **Manrope** (`display-*`, `headline-*`): Geometric warmth for editorial headlines, section titles, and page headers.
- **Inter** (`body-*`, `label-*`): High legibility for dense operational tables, form controls, and visitor instructions.
- **Geist Mono** (`mono-*`): Tabular precision for token numbers (`A001`), wait-time estimates, counter codes, and live status timestamps.

```yaml
typography:
  display-lg:
    fontFamily: "Manrope"
    fontSize: 56px
    fontWeight: 700
    lineHeight: 62px
    letterSpacing: -1.2px
  display-lg-mobile:
    fontFamily: "Manrope"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.6px
  display-md:
    fontFamily: "Manrope"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 46px
    letterSpacing: -0.8px
  display-md-mobile:
    fontFamily: "Manrope"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.4px
  headline-lg:
    fontFamily: "Manrope"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 38px
    letterSpacing: -0.5px
  headline-md:
    fontFamily: "Manrope"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.3px
  headline-sm:
    fontFamily: "Manrope"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: -0.2px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Inter"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.3px
  mono-display:
    fontFamily: "Geist Mono"
    fontSize: 64px
    fontWeight: 700
    lineHeight: 68px
    letterSpacing: -1.5px
  mono-display-mobile:
    fontFamily: "Geist Mono"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.8px
  mono-lg:
    fontFamily: "Geist Mono"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.5px
  mono-md:
    fontFamily: "Geist Mono"
    fontSize: 16px
    fontWeight: 500
    lineHeight: 22px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "Geist Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
```

## Layout & Spacing

Desktop applications (1440px reference) use a persistent 240px left sidebar paired with a fluid main workspace (`max-w-[1440px]`), 24px gutters, and 24px–32px section padding. Tablet (768px) collapses the sidebar into a slide-over drawer with a compact top bar. Mobile (390px) stacks metrics cleanly, converts data tables into structured cards, and provides a sticky bottom bar or compact header with touch targets at least 44px tall.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
```

## Elevation & Depth

QFLOW uses **Tonal Layering + Hairline Borders** rather than heavy drop shadows. Primary cards sit in `surface-container-lowest` (`#FFFFFF`) over the `surface` (`#FAF8F5`) or `surface-container-low` (`#F3EFEA`) canvas, framed by a 1px `outline-variant` (`#DDD7CE`) border. Shadows are reserved strictly for floating modals, dropdown menus, and sticky mobile action bars.

## Shapes

Sharp, architectural, and restrained. We avoid oversized pill cards. Buttons, inputs, and badges use `6px`–`8px` corners; cards and panels use `8px`–`12px` corners; circular/pill shapes (`9999px`) are reserved for status dots and compact status badges.

```yaml
rounded:
  sm: 4px
  DEFAULT: 6px
  md: 8px
  lg: 12px
  xl: 16px
  full: 9999px
```

## Motion & Micro-interaction

Interactions are crisp, immediate, and functional. Hover and focus transitions resolve in `120ms`, while drawers and confirmation dialogs enter smoothly in `200ms`. Nothing loops or pulses unless indicating a live active queue state.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone:** Calm, clear, operational, and respectful. Avoid buzzwords ("Reimagine", "Seamlessly", "Elevate").
- **Capitalisation:** Sentence case for headings, labels, and buttons; uppercase tracking only for compact `label-sm` technical tags when needed.
- **Action Labels:** Use clear verb phrases (`Call Next Token`, `Join Queue`, `Complete Service`, `Export Report`).
- **Numbers & Tokens:** Always render token IDs (`A001`), wait times (`8 min`), and metrics in `tabular-nums` using `Geist Mono`.
- **Demonstration Data:** Clearly label sample/demo indicators where appropriate without inventing fake customer testimonials or certifications.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
