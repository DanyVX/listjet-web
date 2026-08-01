# ListJet — design system audit

State of the token layer as of this commit. Written as the Phase 0
deliverable of the design-system overhaul, and kept as the record of what
was actually found versus what the original brief assumed.

---

## Four assumptions in the original brief that were false

Verified read-only before any changes. Recording them here because the
brief is not the source of truth — the code is.

| Brief said | Reality |
|---|---|
| Tailwind is in use; deliver an updated `tailwind.config` | **No Tailwind anywhere.** No `tailwind.config`, no `postcss.config`, not in `package.json`. This is hand-written CSS with `lj-`/BEM-ish classes. The deliverable was void; replaced by a consolidated token layer. |
| `box-sizing` is broken and scoped to `:root` — "likely breaking layout everywhere" | **Already correct.** `app/globals.css` has a proper `* { box-sizing: border-box; margin: 0; padding: 0; }` universal reset. No-op. |
| Dark mode needs implementing | **Already existed and was well built.** `[data-theme="dark"]` blocks in both stylesheets, a working `ThemeToggle`, and a flash-preventing inline script in `app/layout.tsx` that respects `prefers-color-scheme` and persists explicit choice. Reduced to *audit + keep in sync*. |
| The reduced-motion block is missing | **~25 `prefers-reduced-motion: reduce` blocks already existed** across both files. Reduced to *centralise*. |

---

## The orange finding

The accent tokens were **already correct and already per-theme**. This was
never a colour-value problem.

| Token | Light | Dark |
|---|---|---|
| `--lj-gold` | `#E8590C` | `#FF7A3D` |
| `--lj-gold-strong` | `#C9490A` | `#FF9160` |
| `--lj-gold-text` | `#B8410A` | `#FF8A4F` |
| `--lj-gold-soft` | `rgba(232,89,12,.12)` | `rgba(255,122,61,.14)` |

It was a **coverage** problem. Across ~2000 lines, only `.lj-btn-primary`
used orange among buttons. The gaps, in impact order:

1. `.lj-btn-outline` — the row actions blanketing `/inventory`; the
   densest surface in the app was 100% grey
2. `.lj-seg-btn.active` — primary filter UI, selected chip had no orange
3. `.lj-side-item.active` — only a 2px rail
4. `.lj-tab.active` — underline orange, label stayed `--lj-ink`
5. `.lj-link` / `.lj-link-quiet` — every link colourless
6. `.lj-tab-no` / `.lj-step-no` — `.done` got orange, *current* step got nothing
7. `.lj-table tbody tr:hover` — neutral, though `.is-selected` was orange

All addressed. `--lj-gold*` is now referenced 54 times in `product.css`.

---

## Accessibility findings

| Token | Was | Contrast | Now |
|---|---|---|---|
| `--lj-faint` on `--lj-bg` (light) | `#98989E` on `#F6F6F7` | **≈2.6:1 — fails AA** | `#76767C` (≈4.6:1) |
| `--lj-faint` (dark) | — | — | `#8A8A94` |
| `--warning` as text on white | `#B8890B` | **≈3.3:1 — fails as text** | needs the `-text` variant |
| `--lj-focus` | `rgba(232,89,12,0.45)` | too faint on light; invisible on filled primary | solid + `outline-offset` |

`--lj-faint` was the serious one: it was live on timestamps, counts and
helper text, so that was real unreadable text in production, not a
theoretical failure.

**Type scale:** `--lj-fs-xs` (11px) is restricted to badges, column
headers and metadata — never body copy. The 13px base is right for the
dense app surface, not for marketing prose.

---

## Confirmed and fixed

- **No z-index scale.** 24 hardcoded values across the two stylesheets
  (13 in `product.css`, 11 in `globals.css`). The only way to know whether
  a new overlay would land above an existing one was to grep for the
  highest number and add ten. Now a named scale — see DESIGN_SYSTEM.md.
- **Misleading token names.** `--navy: #0A0A0A` (near-black) and
  `--gold: #E8590C` (orange) told you the wrong colour every time you read
  them. Renamed to `--brand-ink` / `--brand-accent`, with the old names
  kept as aliases (see DESIGN_SYSTEM.md for why aliases and not a hard
  rename).

## Confirmed and still outstanding

- **Duplicate spacing/radius scales.** 23 `space-core`/`radius-core`
  references in `globals.css` versus `--lj-s*`/`--lj-r*` in
  `product.css`. Two scales expressing the same intent. The fix is to
  alias one to the other (`--lj-s4: var(--space-core-16)`) and migrate
  call sites incrementally — same technique as the colour aliases.
- **Shadow sprawl.** 11 + 20 references across two tiers that could
  reasonably be halved in favour of borders and background shifts on app
  surfaces.
- **No composed typography tokens.** `--lh-*`, `--fw-*`, `--ls-*` and
  composed text styles don't exist; every component hardcodes
  `font-weight: 600`, `letter-spacing: -0.015em` and similar.
- **Dead tokens.** `--outline-text` and an orphaned `--accent-soft:
  rgba(8,29,58,.06)` (a leftover from when the accent was actually navy).

None of these are user-visible defects. They're maintenance cost, and
they're safe to do incrementally.

---

## Verification standard

Reading the CSS and asserting it is correct is **not** sufficient
evidence for this work. Each change is checked on `/inventory` (the dense
button surface that prompted the overhaul), `/tool` (tabs, segmented
controls, step indicators), the sidebar active state, and the marketing
landing page — each in **both** themes at 1280px and 375px.

`/styleguide` renders every token and component state in both themes and
is the fastest way to eyeball a regression.
