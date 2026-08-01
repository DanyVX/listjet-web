# ListJet — design system

How to style things here, and why the structure is what it is.
`DESIGN_AUDIT.md` records the state this grew out of.

**There is no Tailwind.** No `tailwind.config`, no PostCSS, not in
`package.json`. Utility classes like `bg-[#E8590C]` will silently do
nothing. Everything is hand-written CSS in two files:

| File | Scope |
|---|---|
| `app/globals.css` | Marketing pages, auth, shared primitives. Unprefixed classes (`.btn`, `.price-card`). |
| `app/product.css` | The logged-in app. `lj-`-prefixed classes (`.lj-btn`, `.lj-card`). Imported by `globals.css`. |

`/styleguide` renders every token and component state in both themes.
Check changes there first.

---

## The one rule

**Components consume semantic tokens. Never a raw hex, never a raw px.**

```css
/* no */
.thing { color: #E8590C; padding: 16px; z-index: 60; }

/* yes */
.thing { color: var(--brand-accent); padding: var(--lj-s4); z-index: var(--z-modal); }
```

This is what keeps both themes correct by construction. A hardcoded hex
is correct in exactly one theme and wrong in the other, and nothing will
tell you — CSS has no type checker.

---

## Colour

### Brand

| Token | Light | Dark | Use for |
|---|---|---|---|
| `--brand-ink` | `#0A0A0A` | — | The dark structural colour |
| `--brand-ink-soft` | `#1A1A1D` | — | Softer structural fills |
| `--brand-accent` | `#E8590C` | `#FF7A3D` | The orange. Primary actions, active states, links. |
| `--brand-accent-light` | `#FF8A4F` | `#FF9160` | Hover/raised accent |
| `--brand-accent-soft` | 13% orange | 16% orange | Accent backgrounds, soft badges |

### Why `--navy` and `--gold` still exist

They were the original names and they were actively misleading —
`--navy` is near-black, `--gold` is orange. They are now **aliases**:

```css
--navy: var(--brand-ink);
--gold: var(--brand-accent);
```

Not independent values. Aliasing rather than hard-renaming is deliberate:
CSS has no type checker, so a missed reference in a 36-site rename fails
**silently and invisibly** — you find out when a customer sees an
unstyled button. Aliasing makes the rename impossible to get wrong and
lets call sites migrate incrementally.

Use the new names in new code. Drop the aliases when
`grep -c -- "--navy\|--gold" app/globals.css` reaches zero.

**Dark mode overrides the role tokens, not the aliases.** If you override
`--gold` directly in a `[data-theme="dark"]` block, `--brand-accent` stays
on the light value and the two drift apart.

### App tokens (`product.css`)

The app has its own `--lj-`-prefixed layer with the same intent:
`--lj-gold` / `--lj-gold-strong` / `--lj-gold-text` / `--lj-gold-soft`,
plus `--lj-ink`, `--lj-muted`, `--lj-faint`, `--lj-bg`, `--lj-surface`,
`--lj-border`.

The three-token pattern — `{name}` / `{name}-text` / `{name}-soft` — is
the model for any new status colour. `-text` must clear **4.5:1** against
the surface it sits on; the base colour usually does not, which is the
entire reason the variant exists.

`--lj-btn-danger` demonstrates the `color-mix` border technique worth
copying for accent borders.

---

## Z-index

Named tiers. Every stacking value above the page belongs here.

| Token | Value | What |
|---|---|---|
| `--z-base` | 1 | Content lifted above a decorative layer |
| `--z-sticky` | 30 | Sticky table headers, in-page bars |
| `--z-drawer-scrim` | 45 | |
| `--z-drawer` | 50 | Slide-overs, mobile sidebar |
| `--z-scrim` | 55 | Full-page scrim behind a modal |
| `--z-modal` | 60 | |
| `--z-palette-scrim` | 90 | |
| `--z-palette` | 91 | Command palette — above modals by design |
| `--z-toast` | 100 | Must clear everything; it reports on everything |
| `--z-progress` | 200 | Scroll/progress hairline, above all chrome |

Literal `0`, `1` and `-1` stay inline — those create a local stacking
context inside one component and never interact with page layering.

Adding a new overlay? Pick the tier it belongs to. If it genuinely sits
between two, add a named token — don't invent `55.5` or `65`.

---

## Spacing and radius

Two scales currently coexist (see the audit). Within a file, use that
file's scale:

- `product.css` → `--lj-s1`…`--lj-s8`, `--lj-r-sm`/`-md`/`-lg`/`-full`
- `globals.css` → `--space-core-*`, `--radius-core-*`

Unifying them is outstanding work and should be done by aliasing one to
the other, then migrating call sites — same reasoning as the colour
aliases.

---

## Accessibility

Non-negotiable, because these are the ones that were actually broken:

- **Body and helper text ≥ 4.5:1.** `--lj-faint` was `#98989E` on
  `#F6F6F7` — 2.6:1, real unreadable text in production. Now `#76767C`.
- **Never use a base status colour as text.** Use its `-text` variant.
- **Focus must be visible on every background**, including filled primary
  buttons. Solid colour, `outline: 2px solid`, `outline-offset: 2px`.
- **`--lj-fs-xs` (11px) is for badges, column headers and metadata only.**
  Never body copy.
- Respect `prefers-reduced-motion` on anything that animates. ~25 blocks
  already do; match them.

---

## Dark mode

Already built: `[data-theme="dark"]` blocks in both stylesheets, a
`ThemeToggle`, and a flash-preventing inline script in `app/layout.tsx`
that reads `prefers-color-scheme` and persists explicit choice. **Don't
rebuild any of that.**

When adding a token, ask whether it needs a dark value. Anything with a
fixed hex that isn't pure structure almost certainly does. Override the
role token, not an alias.

---

## Verification

Reading the CSS and concluding it looks right is not evidence. Check on:

- `/inventory` — the densest button surface
- `/tool` — tabs, segmented controls, step indicators
- Sidebar active state
- The marketing landing page

Each in **both themes** at **1280px and 375px**. `/styleguide` covers
tokens and component states in one screen.
