# Design system

Tokens live in `src/app/globals.css` (`@theme`). Components reference tokens, never raw colours, so the dark theme is
a token swap on `<html class="dark">`.

## Colour

| Token | Light | Use |
|---|---|---|
| `navy` | #0F1C2E | Primary text, primary buttons |
| `ink` | #16263A | Icons, hover |
| `slate` | #586474 | Secondary text |
| `steel` | #8B96A3 | Placeholders, decorative only (not for small text) |
| `offwhite` | #F7F8F5 | Subtle fills |
| `teal` / `teal-strong` | #00A7A0 / #006B66 | Accent; `teal-strong` for text on mist (WCAG AA) |
| `cyan` | #2FC3D5 | Secondary accent, notification dot |
| `mist` | #D9F4F2 | Active states, selected backgrounds |
| `line` | #E3E7EB | Borders |
| `graphite` | #202B36 | Body text |

The organisation accent colour (Settings → Branding) overrides `--color-teal` at runtime.

## Shape, type and motion

* **Radius 0** everywhere (all radius tokens are 0). Only intrinsically circular elements use `rounded-full`
  (avatars, progress rings, step markers, the play button).
* Geist Sans. Large headings weight 300; body 400; labels and key values 500. Hierarchy comes from size and spacing.
* Motion: page fade + 6px rise (220ms), tab indicator shared-layout (200ms), dialogs pop (200ms), menus drop
  (140ms), list insert/remove (180ms). `prefers-reduced-motion` disables transitions; Motion uses `reducedMotion="user"`.
* Scrollbars are hidden globally; content still scrolls.

## Components

* `ui/` — Button (with pending state), Input, Textarea, **Select** (custom listbox), **DateInput** (custom calendar,
  typed dates accepted), **TimeInput** (15-minute list), Dialog (modals; detail views use large modals or pages, never
  side panels), menus, Checkbox, Switch, Badge, ProgressBar, Skeleton.
* `common/` — SectionCard, StatusBadge, DataTable (TanStack, sortable, selectable), Search, Empty/NoResults/Error
  states, QueryBoundary (per-section loading/error), ConfirmationDialog (with optional required reason).
* `charts/` — ProgressRing, SegmentDonut, Sparkline, MetricCard, TrendChart, ReportChart, BarList.
* Layout — floating sidebar (collapsible icon rail), white header with search, theme toggle, notifications, help,
  apps and profile/role switcher; hero banner with the monolith artwork behind real HTML text.

Native browser pickers and dropdowns are never shown: `Input type="date|time"` and `Select` render the LOGIC ONE
components while keeping a hidden native element so React Hook Form `register()` and controlled usage both work.
