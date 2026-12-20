# Design Specification: Kalender Akademik Politeknik Negeri Batam 2026/2027

## Design Read & Direction

- **Design Read:** Reading this as an academic schedule utility (Operate surface) for Politeknik Negeri Batam students, lecturers, and staff, in a Swiss-grid institutional editorial style, dial `ENERGY 1 / RHYTHM 2 / MOTION 2`.
- **Product:** An interactive 15-month academic calendar for Politeknik Negeri Batam 2026/2027 so students, lecturers, and staff can verify exams, registration windows, semester dates, and holidays in seconds.
- **Character:** Calm, exact, institutional.
- **World:** Printed academic almanac and wall planner on maritime paper, structured with hairline rules and tabular numerals.
- **Moments:**
  1. Interactive 15-month year strip (`Jul 2026` to `Sep 2027`) showing per-month activity and semester coverage at a glance.
  2. Monthly calendar grid paired with a live selected-day and monthly agenda inspector.
- **Signature:** Tabular date stamps (`tabular-nums`) paired with 8px square semantic category swatches and crisp hairline borders.

## Color Strategy (System Light & Dark, No Toggle)

Theme switching follows the user's operating system setting via `<meta name="color-scheme" content="light dark">` and `@media (prefers-color-scheme: dark)`.

### Core Palette (WCAG AA Verified)

- **Light neutral ramp:** `#F6F8FA` (canvas), `#FFFFFF` (surface), `#EDF1F5` (raised), `#0F172A` (ink, 16.77:1), `#3B4A5E` (secondary ink, 8.48:1), `#526277` (muted ink, 5.85:1), `#8290A2` (control border, 3.25:1).
- **Dark neutral ramp:** `#0F141B` (canvas), `#161D26` (surface), `#1F2937` (raised), `#EDF2F7` (ink, 16.41:1), `#A3B1C2` (secondary ink, 8.47:1), `#8C9CB0` (muted ink, 6.60:1), `#67778C` (control border, 3.71:1).
- **Single institutional accent:** Polibatam maritime navy `#1A4480` in light mode (9.62:1 with white text) and `#7CB3FA` in dark mode (8.67:1 with `#0B121C` text).
- **Functional category coding:** Six category hues come directly from `data.json` (`kategori_agenda`) and are mapped to WCAG-verified text/surface pairs (5.21:1 to 10.57:1 across light and dark modes). Every category indicator pairs hue with text or a checkmark state so color is never the sole carrier of meaning.

## Decision Log (R-31)

- **Color:** Cool ink-slate neutral surfaces keep dense 62-event schedules readable in long viewing sessions; maritime navy marks active selection and primary actions.
- **Theme mode:** Follows OS `prefers-color-scheme` with no manual toggle, matching the user's request while keeping both modes contrast-verified.
- **Typography:** Single UI family `Source Sans 3` (weights 400, 500, 600) with `tabular-nums` provides clear legibility for Indonesian academic terms and aligned date numbers without startup-default styling.
- **Layout:** Portrait-first vertical hierarchy (header -> spotlight & official note -> selected day & active month summary -> 15-month strip -> view/semester/category controls -> full-width calendar or agenda list -> search box -> bottom export & print bar) that adapts cleanly on tablet and desktop with two-column summary cards and full-width calendar cells.
- **Spacing & Radius:** 4px spacing scale (`4, 8, 12, 16, 20, 24, 32`) with nested radii (`4px` tags/chips, `8px` controls, `12px` panels).
- **Icons:** Minimal authored inline SVGs (16px, 1.5px stroke) restricted to navigation chevrons, search, close, check, print, calendar export, and info notice.
- **Motion:** `MOTION 2` compositor-only (`transform` + `opacity`) transitions using `--ease-enter` (`cubic-bezier(0.16, 1, 0.3, 1)`), `--ease-exit` (`cubic-bezier(0.7, 0, 0.84, 0)`), FLIP sliding segmented indicators, directional calendar month slides, capped list staggers (`<= 6` items), and `@starting-style` native dialog enter/exit. Tiered `prefers-reduced-motion: reduce` removes displacement while keeping short (`<= 150ms`) opacity and color cues.
- **Assets:** Institutional text wordmark only (`Politeknik Negeri Batam`); no unverified logo graphic or fabricated statistics.
