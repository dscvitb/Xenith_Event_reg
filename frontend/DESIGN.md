---
name: Xenith 2.0
description: A stand-up comedy night by DSC, VIT Bhopal, set in a comedy club after dark under one pink neon sign.
colors:
  paper: "#0f0a12"
  surface: "#170f1c"
  fog: "#211729"
  mist: "#35273f"
  brick: "#2a1a26"
  ink: "#f7efe4"
  ink-soft: "#ddd0d6"
  silver: "#cbbfd0"
  muted: "#a796ab"
  rain: "#6f5f76"
  neon: "#ff3e9a"
  neon-hot: "#ff70b4"
  neon-core: "#ffe4f1"
  spot: "#ffc46b"
  signal: "#ff6b5a"
  primary: "#ff3e9a"
  primary-hover: "#ff70b4"
  primary-light: "#2b1324"
  secondary: "#ffc46b"
  accent: "#ff3e9a"
  canvas: "#0f0a12"
  line: "#35273f"
  success: "#63f2c4"
  warning: "#ffc46b"
  danger: "#ff6b5a"
  info: "#cbbfd0"
typography:
  neon:
    fontFamily: "Big Shoulders, system-ui, sans-serif"
    fontSize: "clamp(5rem, 21vw, 10.5rem)"
    fontWeight: 300
    lineHeight: 0.86
    fontVariation: "'opsz' 72"
  display:
    fontFamily: "Big Shoulders, system-ui, sans-serif"
    fontSize: "clamp(3.5rem, 10vw, 8rem)"
    fontWeight: 800
    lineHeight: 0.88
    letterSpacing: "0.005em"
    fontVariation: "'opsz' 72"
  headline:
    fontFamily: "Big Shoulders, system-ui, sans-serif"
    fontSize: "clamp(2.75rem, 7vw, 4.5rem)"
    fontWeight: 800
    lineHeight: 0.88
    fontVariation: "'opsz' 72"
  title:
    fontFamily: "Big Shoulders, system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 800
    lineHeight: 0.88
  body:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.625
  label:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 600
    letterSpacing: "0.14em"
  data:
    fontFamily: "Geist Mono, ui-monospace, monospace"
    fontSize: "0.875rem"
    fontWeight: 400
    fontFeature: "'tnum'"
rounded:
  logo-tile: "6px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  marquee: "20px"
  ticket: "24px"
  full: "9999px"
spacing:
  card-x: "20px"
  page-x-mobile: "20px"
  page-x: "32px"
  section-y: "96px"
  section-y-lg: "128px"
components:
  button-primary:
    backgroundColor: "{colors.neon}"
    textColor: "{colors.paper}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "0 24px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.neon-hot}"
    textColor: "{colors.paper}"
  button-secondary:
    textColor: "{colors.ink}"
    rounded: "{rounded.full}"
    padding: "0 24px"
    height: "44px"
  button-secondary-hover:
    textColor: "{colors.neon-core}"
  button-accent:
    backgroundColor: "{colors.spot}"
    textColor: "{colors.paper}"
    rounded: "{rounded.full}"
  button-success:
    backgroundColor: "{colors.success}"
    textColor: "{colors.paper}"
    rounded: "{rounded.full}"
  button-danger:
    backgroundColor: "{colors.signal}"
    textColor: "{colors.paper}"
    rounded: "{rounded.full}"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "48px"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
  badge-approved:
    backgroundColor: "{colors.success}"
    textColor: "{colors.paper}"
    rounded: "{rounded.full}"
    height: "24px"
  badge-pending:
    textColor: "{colors.spot}"
    rounded: "{rounded.full}"
    height: "24px"
  badge-rejected:
    textColor: "{colors.signal}"
    rounded: "{rounded.full}"
    height: "24px"
  toast:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "14px 16px"
  ticket-stub:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.ticket}"
---

# Design System: Xenith 2.0

## Overview

**Creative North Star: "Neon Late Show"**

A comedy club after dark. The page is a plum-black room with a brick back wall, one warm spotlight on a mic stand, and a pink neon sign that is the only thing that truly glows. Everything else is lit by house light: warm off-white text on dark booths.

Pink neon is the one lit action colour. Spotlight amber does highlights and "waiting". Mint, amber and coral mark ticket status, and each status also has its own form (solid, dashed, struck through), so it reads without colour. Controls are pill-shaped like tubes. The display voice is condensed marquee caps; thin weights of the same family become neon tube lettering.

The persuasive surfaces (home, sign-in) are the full club: brick wall, spotlight, mic, sign. The operational surfaces (register, dashboard, admin, scanner) use the same room, the kit's dark booths and the same pill controls, without the stagecraft.

**Read this first if you are building a page: the token names `paper` and `ink` were kept from the earlier world so existing class names keep compiling, but they have flipped meaning.** `paper` (`bg-paper`) is now the dark night ground and `ink` (`text-ink`) is the light house-light text. `bg-ink text-paper` now produces a light slab with dark text. Use it only on purpose, as the ticket stub does.

**Key Characteristics:**
- Plum-black room, brick back wall with grain, a warm spotlight that falls off into dark at the edges.
- One lit colour: pink neon for the primary action, the active nav tube and focused fields.
- Spotlight amber for highlights (the price, "2.0", focus rings) and for anything waiting on someone.
- Status by form and colour: solid mint = approved, dashed amber = pending, struck-through coral = rejected.
- Pill buttons and badges; softly rounded booths (cards 16px, fields 12px).
- Motion through `motion/react` under `MotionConfig reducedMotion="user"`; the authored moment is the neon sign powering on.

## Colors

A dark, warm-plum room lit by one pink tube and one amber spotlight.

### Primary
- **Neon Tube** (`neon`, also `primary` and `accent`): primary buttons, the active nav underline, the scroll-lit running-order tube, focused field borders, text selection, the caret, the "registration open" dot. **Neon Hot** (`neon-hot`) is its hover. **Neon Core** (`neon-core`) is the white-hot centre of lit lettering, set by the `neon` utility.

### Secondary
- **Spotlight Amber** (`spot`, also `secondary` and `warning`): the spotlight pool, marquee bulbs, the price and "2.0" highlights, the global focus ring, the account initial, and the pending/"with an organiser" state (always dashed).

### Tertiary
- **Approval Mint** (`success`): approved badges, the "done" step mark, success toasts. Solid fill with dark text.
- **Signal Coral** (`signal`, also `danger`): errors, invalid fields, required asterisks, rejection, destructive buttons.

### Neutral
- **Night** (`paper`, also `canvas`): the page ground, the dark text on lit fills.
- **Booth** (`surface`): cards, inputs, toasts, the modal, the sign-in form panel.
- **Raised** (`fog`): skeletons, disabled fields, the info alert.
- **Rule Plum** (`mist`, also `line`): every border and divider.
- **Mortar** (`brick`): the back wall's base shade, used only by the `brick-wall` utility.
- **House Light** (`ink`): primary text. **Soft House Light** (`ink-soft`): running copy and field labels. **Silver** (`silver`, also `info`): secondary display lines ("A stand-up comedy night", "seat").
- **Muted** (`muted`): small secondary text, hints, data labels. Passes 4.5:1 on night, booth and raised.
- **Rain** (`rain`): decorative and large type only (unreached step words, unlit dots, hover borders). Never small text.

### Named Rules
**The One Tube Rule.** Pink neon is the one lit action colour. One primary (neon) button per view; other actions are secondary (outline) or ghost. Neon never marks a status.

**The Form Over Colour Rule.** Approved is a solid mint fill, pending a dashed amber outline, rejected a coral outline with the word struck through. Use `StatusBadge`, `CheckedInBadge`, or the same three forms. Never tell states apart by colour alone.

**The Flipped Names Rule.** `paper` is dark, `ink` is light. Use tokens through Tailwind classes (`bg-paper`, `bg-surface`, `text-ink`, `text-muted`, `border-mist`, `bg-neon`, `text-spot`), never raw hex.

## Typography

**Display Font:** Big Shoulders (variable, `opsz` axis), via `--font-shoulders`
**Body Font:** Bricolage Grotesque (variable, `opsz` and `wdth`), via `--font-bricolage`
**Data Font:** Geist Mono, via `--font-geist-mono` (`font-mono`)

**Character:** Condensed marquee caps for anything that is announced, a warm grotesque with a little wobble for anything that is read, and a mono for raw codes.

### Hierarchy
- **Neon** (300, uppercase, line-height 0.86, `neon` utility): tube lettering. The hero "Xenith", the logo, one lit word in a section head ("in", "One entry."), the active item of the phone menu. Usually wrapped in `NeonSign`.
- **Display** (800, uppercase, line-height 0.88, `font-display` utility): section heads (`clamp(3rem,6vw,5rem)`), closing statements, marquee readouts (`clamp(1.875rem,3.2vw,2.75rem)`, tabular).
- **Headline** (800, `clamp(2.75rem,7vw,4.5rem)`): page titles through `PageHeader`.
- **Title** (800, 1.875–2.25rem): modal titles, empty-state titles, ticket values.
- **Body** (400, 0.9375–1.125rem, line-height 1.625, `ink-soft`): running copy. Keep the measure at about 36rem.
- **Label** (600, 0.625–0.8125rem, tracking 0.14em, uppercase, `caps` utility): every button, badge, field label, nav link, card header and data label.
- **Data** (Geist Mono, `tabular`): raw strings such as registration IDs, UPI transaction refs and emails in admin tables. Shipped surfaces do not use it yet.

### Named Rules
**The Tabular Readout Rule.** Dates, times, prices, counts and detail values use `tabular`. Big readouts use the display face, raw codes use mono.

**The One Lit Word Rule.** Neon lettering is a sign, not a style. Use it for one word or short phrase per section, and let the rest of the heading stay in display caps.

## Layout

Page content sits in `Container` (`max-w-5xl`, 20px side padding, 32px from `sm`). The shell and full-bleed home sections use `max-w-7xl` with the same padding. Sections breathe at 96px vertical, 128px from `lg`. A sticky 64px top bar sits over everything (night at 80% with a backdrop blur). Breakpoints are Tailwind defaults: `md` (768px) swaps the menu sheet for inline links, `lg` (1024px) shows the presenters in the bar and splits two-column layouts, and `xl` (1280px) adds the registration sign.

Mobile first. Grids collapse to one column below `lg`. The marquee runs 2×2 on phones and 4 across from `md`. Sign-in is a single form panel on phones and stage plus form from `lg`.

## Elevation & Depth

Depth comes from light, not from material. The room darkens toward its edges (a radial vignette in `Spotlight`), the spotlight adds a warm pool, and lit things glow pink. Booths sit flat on the ground with a 1px `mist` border. Real shadows belong only to things that float.

### Shadow Vocabulary
- **Tube glow** (`0 8px 24px -10px rgb(255 62 154 / 0.7)`, stronger on hover): primary button. The `glow-pink` utility is the full version for a lit outline.
- **Lit dot** (`0 0 8px 1px` in the dot's own colour): status marks, toast tone dots, the registration dot, lit bulbs.
- **Float** (`0 20px 50px -18px rgb(0 0 0 / 0.9)` and similar deep black drops): toast, phone menu sheet, marquee board.
- **Modal** (`0 30px 80px -24px rgb(0 0 0 / 0.9), 0 0 60px -30px rgb(255 62 154 / 0.5)`): dialog over a 65% black, blurred backdrop.

### Named Rules
**The Only Glow Rule.** Glow means "lit": the primary action, the active tube, an approved or errored dot. Cards, inputs at rest and text blocks do not glow.

## Shapes

Pills for anything you press or read as a state: buttons, badges, the sign-in link, skeletons standing in for buttons. Booths are softly rounded: cards, modal and toast 16px, fields and alerts 12px, the marquee board 20px, the ticket stub 24px. Dots and bulbs are full circles. Rules are 1px `mist`. Badges and status marks use a 1.5px stroke, and dashed means pending. The DSC logo sits on its own white 6px tile.

## Components

All shared pieces live in `components/ui/ui.tsx`, `components/ui/Toast.tsx`, `components/Stage.tsx`, `components/Presenters.tsx` and `components/Navbar.tsx`. **Their export names and props are a contract with teammates.** Restyle them, never rename them or change their API.

### Buttons
- **API:** `Button` / `ButtonLink` / `buttonClass(variant, size)` with `variant` = `primary | accent | secondary | ghost | danger | success`, `size` = `sm (36px) | md (44px) | lg (56px)`, plus `loading` and `fullWidth`. `Arrow` nudges right on hover.
- **Primary:** neon pill, night text, tube glow. Hover goes to neon-hot with a brighter glow. Pressing scales to 0.97.
- **Secondary:** an unlit tube, a 30% house-light outline that warms to a neon outline and glow on hover.
- **Accent / Success / Danger:** solid amber, mint and coral pills with night text. Use them for admin approve and reject.
- **Ghost:** muted text that underlines on hover.
- **Focus:** global 2px amber outline, 3px offset.

### Chips / Badges
- `Badge` tones `neutral | primary | success | warning | danger | info`, 24px pill, 1.5px border, caps 0.625rem.
- `StatusBadge` carries the three forms. `CheckedInBadge`: solid mint "Checked in", neutral outline "Not checked in".

### Cards / Containers
- `Card` = booth fill, 1px mist border, 16px radius, no shadow. `CardHeader` puts a caps title over a mist rule. `CardBody` has 20px padding. `DetailRow` sets caps muted label against a tabular semibold value.
- `Alert` tones `success | warning (dashed) | danger | info` on a booth, 12px radius. Danger uses `role="alert"`.

### Inputs / Fields
- `Field` (render-prop, wires `id`, `aria-invalid`, `aria-describedby`), `Label`, `Input` (48px), `Select` (48px with a drawn chevron), `Textarea`.
- Booth fill, mist border, 12px radius. Hover takes the border to rain. Focus takes it to neon with a 3px pink halo at 22%. Invalid uses a coral border and halo and coral message text. Disabled uses the raised fill and muted text.

### Navigation
- Sticky bar: neon `Logo` plus amber "2.0", the presenter logos (`lg+`), caps links where the active link gets a 2px neon underline that slides between links with the shared `layoutId="nav-tube"`, the registration sign (`xl+`), and the account or a neon-outline "Sign in" pill.
- Phones: "Menu"/"Close" with a drawn icon that morphs, and a sheet that wipes down with `AnimatePresence`. Its links are 2.5rem display caps, with the active one in neon.

### Feedback
- `toast.success | error | info | warning(title, description?)`, already mounted. A booth with a 16px radius, a tone dot (mint, coral, silver, dashed amber), springs up, slides right on exit, holds at most 4.
- `Modal` (native `<dialog>`, Escape and backdrop close it) springs in (stiffness 380, damping 32) from a slight blur. Display title, footer actions on a mist rule.
- `Spinner` is three chasing bulbs. Also `PageLoader`, `Skeleton` (raised, pulsing) and `EmptyState` (display title, amber icon slot).

### Stage pieces (`components/Stage.tsx`)
- **`NeonSign`:** lettering powers on like a tube: stutter, catch, hold (about 1.2–1.5s), then a `buzz` flicker every 7s. The unlit glass is always rendered underneath, and that is what assistive tech reads. This is the site's one authored motion moment.
- **`Spotlight`:** warm cone and floor pool on a `brick-wall` section. It drifts toward the pointer on fine pointers through a soft spring and holds its resting mark otherwise.
- **`MicStand`:** drawn mic in the pool of light. Decorative.
- **`Reveal`:** scroll-in from an already-visible start (opacity 0.35, a small rise, a 3px blur).
- Home-only, built from the same parts: marquee bulbs light in sequence (35ms stagger), a neon tube scales down the running order with scroll, and the ticket stub tilts toward the pointer.

### Presenters
- `Presenters`, `DscLogo` and `VitBhopalLogo` are the binding brand logos, used as supplied. DSC sits on its own white tile and never above 48px. VIT Bhopal uses the official white lockup. Never redraw, recolour or set them in neon.

### Guidance for pages still to build
- **Register form:** `Container` plus `PageHeader`, one `Card` of `Field`s, a single neon submit at `lg`. Show the upload rules (JPG/PNG, 5 MB) as a `hint`, and use a dashed-amber `Alert` for "an organiser will check your payment".
- **Dashboard QR ticket:** lead with `StatusBadge`. Approved shows the QR on a **white** tile with a quiet zone (scanners need dark-on-light; never put a QR on the night ground or in neon). Pending uses the dashed amber state with copy on who checks it and how long it takes. Rejected strikes the status through and shows the reason in coral with a path to resubmit.
- **Admin tables:** booth cards with mist row rules, caps muted headers, `tabular` numbers and `font-mono` for IDs and refs. Status uses `StatusBadge`. Approve is `success`, reject is `danger` behind a `Modal`. No spotlight or brick on admin.
- **Scanner (dim entrance):** keep it high contrast and big. Use display-size results (approved: solid mint panel with night text, "Checked in" spelled out; already used or invalid: coral, struck through, the word spelled out), pill buttons at `lg` (56px) one-handed at the bottom, no glow or flicker on the result, and no reliance on colour. The camera frame gets a plain `ink` or `spot` outline, not neon.

## Do's and Don'ts

### Do:
- **Do** remember `bg-paper` is dark and `text-ink` is light. Build on `bg-paper`/`bg-surface` with `text-ink`/`text-ink-soft`/`text-muted`.
- **Do** keep to one neon (primary) button per view, and make the others secondary or ghost.
- **Do** show status by form: solid mint approved, dashed amber pending, struck-through coral rejected.
- **Do** use `muted` for small secondary text, and keep `rain` for large or decorative text.
- **Do** use pills for buttons and badges, 16px booths for cards, 12px for fields and alerts.
- **Do** animate with `motion/react` and let `MotionConfig reducedMotion="user"` handle reduced motion. Keep easing on `cubic-bezier(0.16, 1, 0.3, 1)` or a damped spring.
- **Do** keep the DSC and VIT Bhopal logos as supplied: DSC on its white tile at 48px or less, VIT in the white lockup.

### Don't:
- **Don't** use `bg-ink text-paper` as a "dark button". In this world it is a light slab.
- **Don't** use neon for status, decoration or body text. It means "the action" or "lit".
- **Don't** put a QR code on the dark ground or tint it. Use black on a white tile.
- **Don't** use neon lettering, `buzz` flicker or the spotlight on operational screens (scanner, admin tables, forms).
- **Don't** add glow to cards, inputs at rest or paragraphs.
- **Don't** use raw hex in page code. Use the tokens.
- **Don't** recolour, redraw or neon-ify the presenter logos.
