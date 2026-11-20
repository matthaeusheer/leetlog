# LeetLog design system

The source of truth for how LeetLog looks. Tokens live in [`src/styles/tokens.css`](../src/styles/tokens.css); primitives in [`src/components/ui/`](../src/components/ui). Views are built only from these.

References: **Vercel Geist** (type, gray scale, hairline borders), **Linear** (density, keyboard-first, quiet chrome), **Radix Colors** (12-step scale semantics), **GitHub** (contribution graph).

## Principles
- Quiet chrome, dense content. The data is the interface.
- Keyboard-first: every view is reachable with `g` + key, everything is searchable with `⌘K`.
- One accent, used only for focus, selection and links. Color otherwise carries meaning (status, topic), never decoration.

## Type
Geist Sans and Geist Mono (`geist` package).

| Token | Size | Use |
|---|---|---|
| `text-12` | 12px | Labels (medium weight), chips, captions |
| `text-13` | 13px | Table cells, dense lists, code |
| `text-14` | 14px | UI text (default body) |
| `text-16` | 16px | Section titles |
| `text-20` | 20px | Page titles |
| `text-24` | 24px | Stat values |
| `text-32` | 32px | Hero numbers (difficulty ring centre) |

- Numbers use `tabular-nums`. Headings use `tracking-tight`. All labels are sentence case.

## Color
One 12-step **gray** scale (`gray-1` … `gray-12`), Radix semantics:

| Step | Use |
|---|---|
| 1 | App background |
| 2 | Subtle surface (nav, code blocks, sticky headers) |
| 3–5 | Element backgrounds: rest / hover / active |
| 6–8 | Borders: subtle / default / strong |
| 9–10 | Placeholder, disabled, icons |
| 11 | Secondary text |
| 12 | Primary text |

- **Accent** (blue): `accent` (solid), `accent-text`, `accent-subtle`. Focus rings, selection, links. Nothing else.
- **Hues** for chips and status: `red orange amber lime green teal cyan blue indigo violet pink gray`, each as `{hue}-bg`, `{hue}-fg` and `{hue}-solid`. Status colors are green (success), amber (warning), orange (due), red (danger), violet (unsolved).
- Every color has a light value (`:root`) and a dark value (`.dark` on `<html>`).
- Entities store a **hue key** (`"amber"`), never a hex color. See `src/lib/hues.ts`.

### Enum chips (handover §3)
| Field | Value → hue |
|---|---|
| Difficulty | Easy → green · Medium → amber · Hard → red |
| Solved? | Yes → green · With hints → amber · With solutions → orange · No → violet |
| Solved before? | Yes → amber · No → violet |

### Topic hues
The sheet's colors mapped to the nearest hue: Arrays & Hashing red · Two Pointers orange · Sliding Window amber · Stack lime · Binary Search blue · Linked List cyan · Trees violet · Tries gray · Heap / Prio Queue red · Backtracking orange · Graphs amber · Advanced Graphs green · 1-D DP indigo · 2-D DP teal · Greedy violet · Intervals cyan · Math & Geometry pink · Bit Manipulation amber · Recursion violet.

## Spacing
4px grid. Only steps **1, 2, 3, 4, 6, 8, 12, 16** exist (4–64px); Tailwind's default scale is removed, so `p-5` generates nothing. Named layout sizes: `nav` (220px), `nav-collapsed` (56px), `popover` (256px), `sheet` (512px), `col-xs/sm/md/lg` (table columns).

## Radius
`rounded-chip` 4px · `rounded-control` 6px (inputs, buttons) · `rounded-card` 8px (cards, popovers, dialogs).

## Elevation
1px hairline borders everywhere. One shadow, `shadow-popover`, used only for popovers, menus and dialogs. Cards have no shadow.

## Motion
120–150ms, `ease-out`, on opacity and transform only (`animate-fade-in`, `animate-pop-in`, `transition-colors duration-150`).

## Icons
lucide-react at 16px (`size-4`), `strokeWidth={1.5}`.

## Layout
- Content column (`PageColumn`, max 72rem) with a **right-side vertical nav** (220px): wordmark, ⌘K search, five views with `g d / g t / g e / g p / g g`, then theme toggle and user menu at the bottom.
- Below 1024px the nav collapses to icons (56px) with tooltips.
- Tracker and graph run full-bleed.

## Banned
Gradients, glassmorphism, emoji in the UI, colored section backgrounds, card shadows, centered hero layouts, and **arbitrary Tailwind values** (`p-[13px]`, `text-[#fff]`). `scripts/check-arbitrary.mjs` fails CI on arbitrary values outside `tokens.css`. Arbitrary *variants* (`data-[state=open]:`) are allowed.

## Primitives (`src/components/ui/`)
| Primitive | Notes |
|---|---|
| `Button` | `primary` / `secondary` / `ghost` / `danger`; `sm` / `md` / `icon` |
| `Input`, `Textarea`, `Label` | `Textarea tabIndents mono` for code (Tab = 4 spaces) |
| `Chip` | Hue-colored label |
| `ChipSelect` | Searchable popover of chips, check on the selected one |
| `DatePicker` | Compact calendar; ISO values, `DD.MM.YYYY` display |
| `Kbd` | Keyboard hint |
| `Card`, `CardHeader` | Hairline container |
| `Stat` | Label + tabular value |
| `EmptyState` | Left-aligned, icon + title + action |
| `Markdown` | GFM + Shiki code blocks |
| `CodeBlock` | Shiki dual theme + copy button |
| `LinkPicker` | Search any entity and link it |
| `Popover`, `Dialog`, `Tooltip`, `DropdownMenu`, `Command` | Radix / cmdk, restyled to tokens |
