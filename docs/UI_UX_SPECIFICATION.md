# QFLOW — UI/UX Specification

> **Related Documents:** [Project Overview](./PROJECT.md) | [PRD](./PRD.md) | [SRS](./SRS.md) | [Decisions Log](./DECISIONS.md)

> **Visual Source of Truth Status:** **Complete.** The full Google Stitch bundle (`qflow_design_system.md` + HTML prototypes `01`, `01b`, `02`–`10`) has been inspected. Nothing in the design system remains `PENDING`.

---

## 1. Brand Identity & Anti-"AI Slop" Craft Principles

- **Product Name:** QFLOW
- **Tagline:** *Less Waiting. Smarter Flow.*
- **Design Philosophy (from `qflow_design_system.md`):**
  - **Editorial Clarity + Operational Precision:** Warm ivory canvas (`#FAF8F5`), cream secondary panels (`#F3EFEA`), pure white elevated cards (`#FFFFFF`), `1px` warm hairline borders (`#DDD7CE`), and deep forest green (`#183B2B`) focal anchors.
  - **Zero Decorative Clutter:** No purple/blue gradients, no neon glows, no glassmorphism, no heavy drop shadows, and no oversized pill cards. Depth comes strictly from tonal layering and `1px` borders; shadows are reserved for floating modals, menus, and sticky mobile bars.
  - **Typography-Driven Hierarchy:** Geometric warmth (**Manrope**) for headings, clean legibility (**Inter**) for controls/tables, and tabular **Geist Mono** (`tabular-nums`) for every token (`A001`), wait estimate (`8 min`), and timestamp.
  - **Respectful Copy:** Calm, operational verb phrases (`Call Next Token`, `Join Queue`, `Complete Service`). Avoid AI marketing clichés (*"Reimagine"*, *"Seamlessly"*, *"Elevate"*).
- **Iconography:** Stitch prototypes use **Material Symbols Outlined** (`18px`–`24px`), while [TRD.md](./TRD.md) proposes inline SVG **`lucide-react`** for offline reliability ([ADR-009](./DECISIONS.md#adr-009-adopt-google-stitch-design-tokens-and-reconcile-icon-library)).
- **Motion:** Functional and fast—`120ms ease-out` for hover/state transitions, `200ms cubic-bezier(0.2, 0, 0, 1)` for modal/drawer enter, `150ms cubic-bezier(0.3, 0, 1, 1)` for exit. Nothing loops or pulses except live active queue indicators, and `prefers-reduced-motion: reduce` is honored.

### Production Hardening Checklist (Removing Prototype / "AI-Slop" Artifacts)
When translating the Stitch HTML prototypes into Next.js React components, **strip every prototype artifact**:
1. **Remove debug/demo chrome:** Delete `DEMO PREVIEW`, `DEMO MODEL`, `DEMO DATA`, `SAMPLE WORKSPACE`, `Sample Data` labels, and inline prototype state-switcher buttons (`Demo: Green/Amber/Red` in `02`, `Preview state:` in `04`, `Preview states:` in `10`).
2. **Eliminate redundant card-header pills:** Keep badges strictly functional (queue status, priority tier, `Online · Synced` / `Offline Mode`). Remove decorative meta-pills like `SOFTWARE` or `AUTHORIZED AUDIT` where plain section subtitles suffice.
3. **Preserve strict visual hierarchy:** On `/staff`, `Now Serving` + `Call Next Token` must remain the unmistakable focal zone; avoid making secondary metrics compete visually with primary actions.
4. **Surface FlowSense Scheduling Explanations cleanly:** Display the deterministic selection reason (e.g., *"Fairness safeguard: A-011 waited 27m"*) as a calm inline sub-caption inside the active token card rather than adding noisy extra boxes.
5. **Real interactive accessibility:** Replace prototype inline `onclick` scripts with proper React state, keyboard shortcuts, focus traps in `role="dialog"` modals, and real skeleton/empty/error states.

---

## 2. Design System Tokens *(Locked from `qflow_design_system.md`)*

### 2.1 Color System
| Token | Hex | Role |
| :--- | :--- | :--- |
| `primary` / `on-primary` | `#183B2B` / `#FFFFFF` | Primary CTAs, active nav, Currently Serving hero cards |
| `primary-container` / `on-primary-container` | `#D2FAE2` / `#002113` | Subtle primary badges, wait pills, secondary text on primary cards |
| `secondary` / `on-secondary` | `#6A8D73` / `#181C19` | Chart series, calm sage accents |
| `secondary-container` / `on-secondary-container` | `#E3ECE5` / `#163722` | Tagline pills, Smart Return Window container, QR badges |
| `surface` / `on-surface` | `#FAF8F5` / `#181C19` | Primary page background and high-contrast ink |
| `surface-container-lowest` | `#FFFFFF` | Cards, tables, inputs, sticky headers |
| `surface-container-low` | `#F3EFEA` | Sidebar, alternating sections, secondary info panels |
| `surface-container` / `surface-container-high` | `#ECE7E0` / `#E4DED6` | Progress tracks, hover fills |
| `on-surface-variant` | `#444844` | Secondary labels, helper copy |
| `outline` / `outline-variant` | `#747874` / `#DDD7CE` | Input placeholders and crisp `1px` card/divider borders |
| `success` / `success-container` / `on-success-container` | `#15803D` / `#DCFCE7` / `#003916` | `Online · Synced`, `Complete Service`, healthy fairness |
| `warning` / `warning-container` / `on-warning-container` | `#B45309` / `#FEF3C7` / `#532200` | `Priority` badges, `Amber · Elevated` CrowdSense pressure |
| `error` / `error-container` / `on-error-container` | `#B91C1C` / `#FEE2E2` / `#690005` | `Emergency Priority`, `Offline Mode` banner, `Red · High Pressure` |
| `info` / `info-container` / `on-info-container` | `#1E40AF` / `#DBEAFE` / `#1E3A8A` | Informational notices |

### 2.2 Typography
| Token | Font | Size / Line-Height | Tracking / Weight | Usage |
| :--- | :--- | :--- | :--- | :--- |
| `display-lg` / `display-lg-mobile` | `Manrope` | `56px / 62px` \| `32px / 38px` | `-1.2px` \| `-0.6px` (`700`) | Marketing hero headline |
| `display-md` / `display-md-mobile` | `Manrope` | `40px / 46px` \| `28px / 34px` | `-0.8px` \| `-0.4px` (`700`) | Section titles, TV counter numeral |
| `headline-lg` / `headline-md` / `headline-sm` | `Manrope` | `32/38` \| `22/28` \| `18/24` | `-0.5`..`-0.2px` (`600`) | Page titles, card headings |
| `body-lg` / `body-md` / `body-sm` | `Inter` | `16/24` \| `14/20` \| `13/18` | `0px` (`400`) | Inputs, body copy, meta captions |
| `label-lg` / `label-md` / `label-sm` | `Inter` | `14/20` \| `12/16` \| `11/14` | `0.1`..`0.3px` (`600`/`500`) | Buttons, table headers, badges |
| `mono-display` / `mono-display-mobile` | `Geist Mono` | `64px / 68px` \| `32px / 36px` | `-1.5px` \| `-0.8px` (`700`) | Hero token code (`A005`, `A001`) |
| `mono-lg` / `mono-md` / `mono-sm` | `Geist Mono` | `28/32` \| `16/22` \| `12/16` | `-0.5`..`0.2px` | KPI numerals, token codes, timestamps |

### 2.3 Radii & Spacing
- **Radii:** `sm: 4px`, `DEFAULT: 6px`, `md: 8px`, `lg: 12px`, `xl: 16px`, `full: 9999px`
- **Spacing Tokens:** `gutter-xs: 4px`, `gutter-sm: 8px`, `gutter-md: 16px`, `gutter-lg: 24px`, `gutter-xl: 32px`, `section: 48px`, `page-margin: 24px`

---

## 3. Responsive Breakpoints & Shell

| Target Class | Width Range | Layout Pattern | Primary Screens |
| :--- | :--- | :--- | :--- |
| **Mobile** | `360px – 639px` | Single-column stack; tables convert to structured cards; `>= 44px` touch targets | `/q/[orgSlug]`, `/track/[tokenId]`, `/login`, mobile `/staff` |
| **Tablet** | `640px – 1023px` | Collapsible slide-over sidebar drawer + compact `64px` top bar | `/staff`, `/q/[orgSlug]` |
| **Desktop** | `1024px – 1440px+` | Persistent `240px` left sidebar + fluid workspace (`max-w-[1440px]`, `24px` gutters) | `/staff`, `/staff/queues/[id]`, `/admin/*` |
| **Public TV / Kiosk** | `1280px+` (`16:9`) | Full-screen light high-contrast board (no sidebar) | `/display/[orgSlug]` |

---

## 4. Screen Inventory (`01`–`10` Stitch Prototypes)

| Stitch # | Route | Screen Name | Layout & Functional Contents | Scope |
| :--- | :--- | :--- | :--- | :--- |
| **01 / 01b** | `/` | **Marketing Landing Page** | Two Stitch variants (`01` editorial split hero; `01b` India enterprise SaaS centered hero + 4-sector grid). Selection tracked in `OPEN-008`. | **Post-MVP / Optional** |
| **02** | `/staff` | **Staff Operations Dashboard** | Persistent sidebar + org/counter top bar + offline banner; `Emergency Priority` modal; 4 KPIs; **CrowdSense** pressure panel; `Now Serving` focal card (`Call Next Token`, `Complete Service`, `Recall`, `Skip Token`) + FlowSense reason + `Recent Activity`; searchable `Upcoming Queue` table/cards | **MVP** |
| **03** | `/q/[orgSlug]` | **Visitor Join Queue** | `max-w-md` mobile card flow: Org header + QR badge; `1. Choose service` radio cards with wait pills; `2. Your details` (optional name + optional mobile); `Accessibility & priority` checkboxes (`Request Priority Queue`, `Wheelchair or mobility assistance`); 24h privacy notice; `min-h-14` `Join Queue` CTA | **MVP** |
| **04** | `/track/[tokenId]` | **Token Confirmation & Live Tracking** | `max-w-md` view: Org header + `Live` pill; `mono-display` token; **Smart Return Window** (`secondary-container` clock range + wait range); `Queue Position` & `Alerts`; `Currently Serving` strip; 4-step `Queue Progress` bar; `Near-turn alert` toggle (chime & vibrate at 2 away); `Instructions`; self-cancel | **MVP** |
| **05** | `/display/[orgSlug]` | **Public Queue Display** | Light `#FAF8F5` high-contrast TV board: Header with Org badge, `Live · Local Sync`, `mono-lg` clock; 7-col `Now Serving` (`#183B2B` primary card + `border-2 border-warning` Priority Call + third counter); 5-col `Up Next` + `Recently Completed`; bottom `Announcement` bar | **MVP** |
| **06** | `/admin/analytics` | **Analytics & FlowSense Intelligence** | `Today`/`7 Days` toggle; 5 KPIs; **FlowSense Intelligence** 5-card band; **FairFlow** panel (Priority/Regular bar, Max Streak cap, Wait-Time Aging, decision log); Peak-Hour bar chart; Wait Distribution bars; Counter Performance table | **Phase 2** |
| **07** | `/admin/queues` | **Queue & Counter Management** | Counter config cards + `Add Counter`; `Priority Rules & Fairness Protection` (`Max Priority Streak`, `Standard Fairness Escalation`, `Auto-hold skipped tokens for 15 minutes`); `Token Prefix & Reset` | **Phase 2** *(Seeded in `<4h` MVP)* |
| **08** | `/admin/settings` | **Organization Settings & Offline Config** | Profile & branding; Staff & Roles; Notifications & Data Retention (`Browser & Display Chime`, `24h`/`7d` PII retention, `SMS Gateway`); `Offline Mode & Local Sync` (`Enable Offline Queue Buffer`, local sync interval, pending local writes); `Connected Hardware` (`Thermal Token Printer`, `Lobby TV HDMI Display`); `System Health` (`Sync Engine`, `Browser Storage`, `Last Backup`) | **Phase 2** |
| **09** | `/staff/queues/[id]` | **Queue Details & Live Queue Overview** | Deep single-queue command center: Header controls (`Add Visitor`, `Pause Queue`, `Call Next Visitor`), 9-metric live bar, filterable token table (`All`, `Waiting`, `Called`, `Serving`, `Completed`, `Skipped`, `Priority`), inline **CrowdSense** & **FairFlow**, **Queue Activity Timeline**, and modals (`Pause`, `Authorize Priority Change` with PIN, `Transfer Token`, `Cancel Token`, `Add Visitor`) | **Phase 2** |
| **10** | `/login` | **Unified Authentication** | Centered `max-w-md` card with segmented mode tabs (`Login`, `Sign Up`, `Forgot Password`), email/password visibility toggle, Remember me, Google OAuth button, inline error/success banners | **MVP (`Login`) / Phase 2 (`Sign Up`)** |

---

## 5. Accessibility & UI States Matrix

- **WCAG 2.1 AA:** All body ink (`#181C19` on `#FAF8F5`/`#FFFFFF`, `#FFFFFF` on `#183B2B`) meets `>= 4.5:1`; token numerals meet `>= 3:1`. Status/priority badges always combine color with text and/or icon.
- **Touch Targets & Live Regions:** `>= 44px` interactive controls (`min-h-12`/`min-h-14` primary mobile CTAs); `aria-live="polite"` for queue position updates and `aria-live="assertive"` when token becomes `called`.
- **States:** Loading skeletons match card geometry (`0` layout shift); empty queues keep primary navigation intact with clear guidance; offline state turns the top-bar pill red (`Offline Mode`) and shows a non-blocking `error-container` banner without blanking `/display/[orgSlug]` or `/track/[tokenId]`.

---

## 6. Stitch Export Audit: Missing Assets & Responsive Fixes

During inspection of `stitch_qflow_smart_queue_platform.zip`, the following gaps were identified and must be addressed during Next.js conversion:

1. **Missing Sticker-Sheet `components/` Folder:** `qflow_design_system.md` references `@components/badge.html`, `button.html`, `card.html`, `input-field.html`, and `table.html`, which were not included in the ZIP. Implement equivalent reusable React components under `src/components/ui/` matching the `data-component-id` tokens observed in `01`–`03`.
2. **Missing QR Poster / Print Screen & Brand Logo Assets:** No image/SVG logo files exist (`Q` monogram uses a CSS span; only 1 inline `<svg>` exists for Google OAuth in `10`), and no dedicated QR poster/print screen was exported. Include a lightweight QR poster modal/route (`/staff` QR modal) in MVP.
3. **Hardcoded Canvas Viewport Heights:** All 11 HTML files hardcode `min-h-[1024px]` or `min-h-[884px]` (annotated `data-stitch-vh="...===min-h-screen"`). Replace with `min-h-screen` in React.
4. **Responsive Table & Filter Parity:**
   - Screen `06` (`Counter Performance Comparison` table) relies only on `overflow-x-auto` and lacks a `md:hidden` mobile card layout.
   - Screens `02` and `09` include mobile card fallbacks, but omit some rows compared to the desktop table, and `02`'s search filter only targets desktop `.queue-row` elements. Unify data rendering from one shared state array.
5. **Mobile Sidebar Drawer Accessibility:** `02`, `06`, `07`, `08`, and `09` toggle `<aside>` without a backdrop overlay, Escape-key close, or focus trap. Use a proper accessible drawer component in React.
6. **Dead Navigation Links:** Sidebar/navbar links across `01`–`09` use `href="#"` placeholders and must be wired to Next.js `<Link>` routes.
