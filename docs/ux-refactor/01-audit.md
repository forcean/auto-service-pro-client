# AutoServicePro — UX/UI Audit & Refactoring Plan (Automotive Tech 2.0)

Status: Phase 1 (discovery + audit) complete. No source files changed.
Date: 2026-12-07

---

## 1. Architecture summary

| Item | Finding |
|---|---|
| Angular | 19.2.15, **NgModule-based** (`standalone: false` enforced by schematics), lazy feature modules, `PreloadAllModules` |
| Tailwind | **3.4.18**, empty `theme.extend`, no `darkMode` setting, no plugins |
| Styling | `src/styles.scss` + `assets/styles/_color.scss` / `_variables.scss` / `_fonts.scss` (SCSS vars, old green palette `#88c273`) + Tailwind utilities + 84 component `.scss` files |
| Icons | `lucide-angular` 0.553 (263 usages) **plus** 74 SVG/PNG `<img>` icons from `assets/img` (sidebar menu icons come from the server as file paths) plus 11 inline `<svg>` |
| Font | Kanit, loaded as **three separate families** (`KanitRegular`, `KanitLight`, `KanitMedium`) with no weight mapping |
| Overlays | `app-modal-common` (service-driven alert/confirm), `app-toast` (service), 16 other hand-built overlay implementations |
| Charts / calendar | ApexCharts, FullCalendar (breezy theme, emerald palette) |
| Auth / RBAC | `AuthGuard` on `/portal`; `PermissionGuard` + `data.permission` per route; **sidebar menu tree comes from the API** (`UserService.getMenu()`), which drives role-based navigation |
| Theme | **None.** No dark mode, no `dark:` classes (0 occurrences), no theme service |
| Lint | **No lint target configured** (no ESLint config, no `lint` in angular.json) |

### Route inventory (under `/portal`, all inside `CommonLayoutPagesComponent`)

| Module | Routes | Permission |
|---|---|---|
| landing (dashboard) | `landing` | view:home |
| operations | `operations`, `operations/control-center` | view:operations-daily, view:executive-report |
| customers | `customers` | view:customer-crm |
| vehicle | list, `create`, `catalog`, `:plate/:province`, `:plate/:province/edit` | *-customer-vehicle, create-vehicle |
| repair | `work-orders`, `work-orders/:id`, `team-assignment(/:id)`, `my-assignment`, `quotation`, `quotation/create`, `quotation/:no/approval`, `presets` | view:work-orders, menu:team-assignment, view:tasks, *:quotation(s) |
| product | `list`, `create`, `update/:id`, `detail/:id` | *:product |
| stock | `part-transaction`, `part-issues`, `notifications`, `purchase-orders`, `stock-counts`, `type-brand` | view:stock-detail, view:issue, purchase-orders, stock-counts, create:product |
| billing | `billing`, `billing/payment`, `billing/accounting` | view:invoices, accounting-ledger |
| warranty | `warranty` | view:warranty-claims |
| corporate-admin | `account`, `account/create`, `account/detail/:id`, `platform-status` | *:user, platform-status |
| user | `user/profile` | — |
| outside shell | `auth/login`, `auth/register`, `not-found` | — |

**About 36 screens in total** (92 templates, 15.4k template lines). The largest are billing-workspace (1,165 lines), work-order-flow (1,091) and landing (753).

---

## 2. Baseline (measured before any change)

| Check | Result |
|---|---|
| `ng build` (production) | **FAILS**: 6 budget errors (initial bundle 1.34 MB > 1 MB; 5 component stylesheets > 8 kB, e.g. `lazy-load-table.component.scss` = **134 kB**) |
| `ng build --configuration development` | Compiles, no TS errors |
| `ng test` (ChromeHeadless) | **51 FAILED / 52 passed of 103**. Causes: missing `HttpClient`/`ActivatedRoute` providers (25), unknown elements / NG0304 (24), undefined inputs (5). These are scaffold specs that predate this work. |
| Lint | Not available |
| Working tree | **156 uncommitted changes** (124 modified, 32 untracked) on `develop` |

The UI refactor must not make these numbers worse. "No regression" in this plan means: dev build still compiles; test failures ≤ 51 and none newly introduced; production build errors ≤ 6. The plan also aims to fix the budget errors.

---

## 3. Measured inconsistency

| Metric | Count |
|---|---|
| Hardcoded hex colours | 411 in HTML, 774 in SCSS, 75 in TS |
| Tailwind arbitrary values `x-[…]` | 923 (top: `text-[11px]` ×113, `text-[10px]` ×92, `bg-[#fffefa]` ×24) |
| Tailwind colour families used | 16 (slate 2300, emerald 418, indigo 294, amber 293, rose 272, sky 172, blue 106, gray 76, violet, red, purple, yellow, green, orange, **teal 2**, cyan) |
| Brand teal `#0D9488` used | effectively **0** |
| Primary-button colours | indigo-700, emerald-700, slate-900, sky-700, slate-800… |
| Radius variants | `rounded-xl` 443, `-lg` 289, `-2xl` 238, `-3xl` 58, `-md` 41 |
| Shadow variants | 10, incl. `shadow-xs` ×53 and `shadow-2xs` ×15, **which are Tailwind v4 names and generate nothing in 3.4** |
| `<h1>` sizes | text-2xl ×17, text-3xl ×11, text-4xl, text-[32px], text-xl… |
| Gradients | 54 `bg-gradient-to-*` |
| Component SCSS re-emitting `@tailwind` | 16 files (one includes `@tailwind base`), which causes the 134 kB stylesheet |
| `!important` in SCSS | 44 |
| `: any` in TS (non-spec) | 69 |

---

## 4. Audit findings

Priority: C = Critical, H = High, M = Medium, L = Low. Risk = regression risk of the fix.

| # | Location | Current | Problem | Recommendation | Pri | Risk |
|---|---|---|---|---|---|---|
| 1 | Whole app | No theme system | Dark mode impossible without touching every colour | CSS-variable tokens in `:root` / `[data-theme=dark]`, mapped into `tailwind.config.js` semantic colours (`bg-surface`, `text-fg-muted`, `border-default`…), `darkMode: ['class', '[data-theme="dark"]']`, `ThemeService` + inline pre-boot script in `index.html` | C | Low (additive) |
| 2 | Whole app | 16 colour families, brand teal unused, old `$color-primary #88c273` | No brand identity; primary action differs per page | Map brand palette to semantic tokens; migrate raw palette classes per screen | C | Med (visual only) |
| 3 | `styles.scss` `html { font-size: clamp(14px, 1.1vw+10px, 20px) }` | Root font is 20 px at ≥ 910 px wide | Everything in rem is ~25 % larger on desktop, which causes the "oversized heading" and low-density feel. Also unpredictable at each width. | Fixed 16 px root (Tailwind's assumption) with a deliberate type scale. **Changes the density of every screen**, so it needs your sign-off. | H | Med–High |
| 4 | `_fonts.scss` | Kanit as 3 separate families | `font-bold`/`font-semibold` (very common) produce **synthetic bold** from KanitRegular, and `font-sans` (6 pages) silently drops Kanit for the system font | One `Kanit` family with `@font-face` per weight (300/400/500/600*), set `theme.fontFamily.sans = ['Kanit', …]` | H | Low |
| 5 | 16 component SCSS files | `@tailwind base/components/utilities` inside component styles | 134 kB stylesheet, prod build fails, preflight duplicated per component | Remove directives; keep `@apply`-only rules (Tailwind 3 resolves `@apply` without them) | H | Low |
| 6 | Shadows | `shadow-xs` / `shadow-2xs` used 68× | Classes don't exist in TW 3.4, so intended elevation is missing | Define `boxShadow.xs/2xs` tokens (or map to the token scale) | M | Low |
| 7 | Global `.table` in `styles.scss` | Dark green `#166534` header, centred cells, white body | Only 10 of 20 table templates use it, the other 10 roll their own; numbers are centred (should be right-aligned); not theme-aware | One `.ds-table` standard (token colours, left text / right numeric, sticky header, density) and migrate the 6 `table-*` shared components | H | Med |
| 8 | Modals | 16 hand-built overlays + `modal-common` | Inconsistent sizes, padding, close behaviour; only 12 have `role="dialog"`; no focus trap or Esc handling in most | Shared `ds-dialog` shell (overlay, panel, header/body/footer slots, Esc, focus trap, `aria-modal`); keep each modal's logic and only swap its shell | H | Med |
| 9 | Page headers | Every page hand-builds icon tile + h1 + description; `app-content-title` used in only 5 places | 6 different h1 sizes; inconsistent action placement | Upgrade `app-content-title` → `app-page-header` (title, description, breadcrumb, actions slot) | H | Low |
| 10 | Page roots | 13 pages use `min-h-screen`, some set own `bg-[#F8FAFC]` + `p-4 md:p-8` | Double scroll height inside the shell's scroll container; inconsistent gutters | Shell owns background and padding; pages use `ds-page` container | M | Low |
| 11 | Buttons | 417 buttons, ~10 primary styles, 13 without `type` | Inconsistent hierarchy; `type`-less buttons inside forms submit | `.btn` + variants (`primary/secondary/ghost/danger`, sizes `sm/md`) as Tailwind component classes; add `type="button"` | H | Low–Med |
| 12 | Inputs | Mixed `border-gray-300 text-[#000d19] text-xs rounded-xl` | Inconsistent heights, focus rings, error states | `.field`, `.input`, `.label`, `.field-error` component classes; `custom-select` aligned | H | Low |
| 13 | Status badges | Per-page ngClass maps with emerald/amber/rose/sky/indigo/violet | Same status has different colours on different pages; colour is the only cue in places | Shared `app-status-badge` driven by a status→tone map (success/warning/danger/info/neutral) + dot/icon + text | M | Low |
| 14 | Header | Logo, fullscreen `<img>` button, profile | No page context, no theme switch, fullscreen button has no accessible name and uses img icon | Header: current page title or breadcrumb, theme switcher, profile; lucide icons; aria-labels | H | Low |
| 15 | Sidebar | Overlay drawer at every width (`translateX(-105%)` unless open) | On desktop the nav is hidden by default, so there's no persistent navigation in an ERP used all day | Persistent sidebar ≥ 1024 px (collapsible to icon rail), drawer < 1024 px; **keep menu-from-API and permission logic untouched** | H | Med |
| 16 | Sidebar icons | Server-supplied SVG paths in `assets/img/menu` | Fixed-colour SVGs can't follow active state or dark mode | Render via CSS `mask-image` so they inherit `currentColor` (no API change) | M | Low |
| 17 | Micro type | `text-[10px]` ×92, `text-[11px]` ×113, `text-[9px]` ×9 | Below readable size for Thai script (tone marks clip) | Minimum 12 px; map to `text-2xs` (12 px) / `text-xs` tokens | M | Low |
| 18 | `html, body { overflow-y: hidden }` + `.scrollable-items` | Shell controls scroll | Works, but auth/not-found pages outside the shell can't scroll on small screens | Scope `overflow:hidden` to the shell only | M | Med |
| 19 | Accessibility | 125 `outline-none`, 8 `<img>` without alt, colour-only statuses | Focus invisible where `outline-none` lacks a ring | Global `:focus-visible` ring token; audit `outline-none` usages | M | Low |
| 20 | FullCalendar / ApexCharts | Emerald palette, hard-coded | Won't follow theme | Override calendar CSS vars from tokens; pass token colours to Apex options via ThemeService | M | Low |
| 21 | Print styles | `#print-section` global print CSS | Must stay white on paper in dark mode | Force light tokens inside `@media print` | M | Low |
| 22 | `index.html` | `lang="en"`, favicon from external CDN (flaticon) | Wrong language for screen readers; external dependency | `lang="th"`, local favicon | L | Low |
| 23 | Commented-out CSS | ~200 lines in `styles.scss`, `_variables.scss` | Noise | Delete during foundation | L | Low |

### Shared components: keep / standardise / feature-specific

- **Standardise into the design system:** content-title → page-header, pagination, modal-common, toast, custom-select, custom-search-select, file-upload, strong-password-input, table-* (6), lazy-load-table (skeleton).
- **New, small:** status-badge, empty-state, dialog shell, theme-switcher. Nothing else. No component library.
- **Stay feature-specific; only restyle to tokens:** vehicle-*, work-order-card, product-card/filter/form, stock-*, part-issue-modal, receive-stock-modal, payment-cash-flow, invoice-preview-canvas, appointment-modal, create-work-order-modal, task-edit-modal, service-history-panel, license-plate-input.

---

## 5. Design system proposal

**Token layer** (`src/assets/styles/_tokens.scss`): CSS custom properties as RGB channels so Tailwind opacity modifiers work (`bg-primary/10`).

```
Light (:root)                      Dark ([data-theme="dark"])
--bg            #F8FAFC            #0B1220
--surface       #FFFFFF            #1E293B
--surface-elev  #FFFFFF            #243247
--surface-muted #F1F5F9            #162032
--fg            #0F172A            #F8FAFC
--fg-secondary  #475569            #CBD5E1
--fg-muted      #64748B            #94A3B8
--border        #E2E8F0            #334155
--border-strong #CBD5E1            #475569
--primary       #0D9488            #0D9488  (fills)  / text-on-dark uses accent
--primary-hover #0F766E            #14B8A6
--primary-active#115E59            #0D9488
--accent        #2DD4BF            #2DD4BF
--focus-ring    #2DD4BF            #2DD4BF
--success/warning/danger/info: emerald/amber/rose/sky 600 (light), 400 (dark) + subtle bg variants
--disabled      #94A3B8 / #475569
```

Contrast checks: white on #0D9488 = 3.74:1, which passes AA only for large or bold text and UI components. Primary **buttons** therefore use 600-weight 14 px+ labels, and primary-coloured **body text** uses `primary-hover` (#0F766E, 5.5:1) in light mode and the accent in dark mode.

**Tailwind config:** semantic colours (`bg`, `surface`, `fg`, `border`, `primary`, `accent`, `success`…), `fontFamily.sans = Kanit`, `fontSize` scale (12/13/14/16/18/20/24), `borderRadius` (sm 6, md 8, lg 12 for cards, xl 16 for modals only), `boxShadow` (xs, sm, md, overlay), `darkMode: ['class','[data-theme="dark"]']`.

**Component classes** (`@layer components` in a new `_components.scss`): `.btn*`, `.input`, `.label`, `.field-hint`, `.field-error`, `.card`, `.ds-table`, `.badge*`, `.ds-page`, `.section-title`.

**Theme:** `ThemeService` (light | dark | system, localStorage `asp-theme`, `matchMedia` listener) + a 6-line inline script in `index.html` that sets `data-theme` before Angular boots, so there is no flash.

---

## 6. Implementation plan (phased, verified at each gate)

| Phase | Scope | Gate |
|---|---|---|
| **0. Prerequisite** | Isolate your 156 uncommitted changes (your call: commit / stash / branch) so the refactor diff is reviewable | — |
| **1. Foundation** | tokens, Tailwind config, Kanit weights, ThemeService + no-flash script, component classes, remove `@tailwind` from component SCSS (#5), fix shadow tokens (#6), delete dead CSS | dev build OK; prod budget errors ↓; tests ≤ 51 fail |
| **2. Shell** | header (page context, theme switch), persistent/collapsible sidebar with drawer on mobile, page container, focus ring | manual check at 375 / 768 / 1024 / 1440, both themes |
| **3. Shared components** | page-header, dialog shell, status-badge, empty-state, table standard, pagination, selects, toast, modal-common | each consumer still renders; tests |
| **4. Screens, in order of daily use** | work-orders → work-order detail/flow → my-assignment → quotation (list/create/approval/presets) → vehicles → customers → landing/operations → stock (6) → product (4) → billing (3) → warranty → corporate-admin (4) → profile → auth / not-found | per-screen checklist (§14 quality gates) |
| **5. Verification** | responsive pass at 7 widths, a11y pass, build/test, final report | numbers vs baseline |

A screen counts as done only when it uses tokens only (no raw hex or palette classes) and has been checked in light and dark mode at mobile and desktop widths.

---

## 7. Known limits of this audit

- No visual run of the app yet: it needs the backend (`proxy.conf.json`) and a login. Responsive and visual findings come from code reading. I'll verify them in the browser once the app can run against an environment.
- Menu icons, labels and grouping come from the API (`autoservice.menus.import.json`). Changing menu *grouping* would be a data change, which is out of scope. The redesign only restyles the menu.
