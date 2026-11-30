# Ruta — LiveDub Voice design system

Every screen of the LiveDub Voice panel uses the **Ruta** design system. This page explains the idea, the tokens and the components so the app keeps one consistent look as it grows.

| Dark                                        | Light                                         |
| ------------------------------------------- | --------------------------------------------- |
| ![Home, dark](images/home-dark.jpg)         | ![Home, light](images/home-light.jpg)         |
| ![Settings, dark](images/settings-dark.jpg) | ![Settings, light](images/settings-light.jpg) |

## Concept

LiveDub Voice is about travel between languages. Each translation direction is a **route** between two languages:

- **Incoming** (others → you) is the **teal** route.
- **Outgoing** (you → others) is the **coral** route.

The signature motif is the `LanguageRoute`: two language chips joined by a dashed line with a small plane in the middle, in the direction's color. The source chip reads `Auto` / `Cualquiera`, since the translator detects the spoken language itself; the destination chip shows the target code (`ES`, `JA`, …) and is filled ("where you land").

Cards have a subtle **boarding-pass** feel: rounded corners, a hairline border, an optional colored stripe on top for a direction and an optional perforated divider. The overall look is **flat and calm**: no gradients, no glow, minimal shadows. The app runs next to games and calls, so it should never compete for attention.

## Color meanings

Colors carry meaning. Use them for that meaning only, everywhere (buttons, toggles, status, captions, charts).

| Token family       | Meaning                                     | Examples                                         |
| ------------------ | ------------------------------------------- | ------------------------------------------------ |
| `--color-incoming` | Incoming direction (others → you)           | Incoming card stripe, "Start incoming", toggles  |
| `--color-outgoing` | Outgoing direction (you → others)           | Outgoing card stripe, "Start outgoing", toggles  |
| `--color-sun`      | Warnings, highlights, "coming soon"         | Active nav marker, warning notices, focus (dark) |
| `--color-danger`   | Errors and destructive actions              | Error notices, failed status                     |
| `--color-text`     | Neutral actions that belong to no direction | Primary "Save" button                            |

There is no "success green": a success message uses the neutral ink color and a check icon, so green never gets confused with teal (incoming).

## Tokens

All tokens are CSS custom properties in [`src/styles/tokens.css`](../src/styles/tokens.css). The theme follows `prefers-color-scheme`; setting `data-theme="light"` or `data-theme="dark"` on `<html>` forces one (hook for a future theme toggle).

### Colors

| Token                    | Dark      | Light     | Notes                                             |
| ------------------------ | --------- | --------- | ------------------------------------------------- |
| `--color-bg`             | `#0B1A2A` | `#F7F3EC` | App background (light = sand/paper)               |
| `--color-surface`        | `#12263A` | `#FFFFFF` | Cards, sidebar                                    |
| `--color-surface-raised` | `#1A3350` | `#EFE8DB` | Hover, active nav item, toggle track              |
| `--color-border`         | `#24405F` | `#E4DCCD` | Hairlines (decorative only)                       |
| `--color-border-strong`  | `#5B7896` | `#8C7F6A` | Borders of form controls (≥ 3:1 against surfaces) |
| `--color-text`           | `#EAF2F7` | `#12263A` | Body text                                         |
| `--color-text-muted`     | `#8FA6BA` | `#5B6B7A` | Secondary text, hints                             |
| `--color-incoming`       | `#2EC4B6` | `#0A6F67` | Teal                                              |
| `--color-on-incoming`    | `#04342C` | `#FFFFFF` | Text on a teal fill                               |
| `--color-outgoing`       | `#FF7A59` | `#B23F24` | Coral                                             |
| `--color-on-outgoing`    | `#4A1B0C` | `#FFFFFF` | Text on a coral fill                              |
| `--color-sun`            | `#FFC857` | `#B7791F` | Amber, for fills, dots, icons and markers         |
| `--color-sun-text`       | `#FFC857` | `#8C5A00` | Amber when used as text                           |
| `--color-danger`         | `#F25F82` | `#C81E4A` | Errors                                            |
| `--color-focus`          | `#FFC857` | `#0A6F67` | Focus ring                                        |

Each accent also has a `-soft` variant (`--color-incoming-soft`, …): a translucent tint for chip and notice backgrounds.

### Contrast (WCAG AA)

Every text/background pair in use meets AA: 4.5:1 for body text, 3:1 for large text and UI parts. A few shades from the original palette were adjusted to get there:

| Token                    | Original  | Now       | Why                                                                                     |
| ------------------------ | --------- | --------- | --------------------------------------------------------------------------------------- |
| Dark `--color-danger`    | `#EF476F` | `#F25F82` | 4.25:1 on surface → 4.94:1                                                              |
| Light `--color-incoming` | `#0B7A71` | `#0A6F67` | 4.27:1 on surface-raised → 4.95:1 (white on it: 5.20 → 6.03)                            |
| Light `--color-outgoing` | `#C2462A` | `#B23F24` | 4.10:1 on surface-raised → 4.75:1 (white on it: 5.00 → 5.79)                            |
| Light `--color-sun-text` | —         | `#8C5A00` | `#B7791F` is only 3.29–3.64:1 as text; it stays as `--color-sun` for fills, dots, icons |
| `--color-border-strong`  | —         | new       | Hairline borders are ~1.4:1, too faint to outline an input; controls use this instead   |

Key ratios: text on bg 15.5 (dark) / 13.9 (light); muted on surface 6.1 / 5.5; on-incoming on incoming 6.3 / 6.0; on-outgoing on outgoing 5.6 / 5.8. Avoid colored or muted text on `--color-surface-raised` in light mode (muted is exactly 4.5:1 there).

### Typography

- **Font:** Plus Jakarta Sans (variable, OFL-1.1), bundled through `@fontsource-variable/plus-jakarta-sans`. Never load fonts from a CDN: the app must work offline.
- **Numbers, costs and durations:** the monospace stack (`--font-mono`, Cascadia Mono → Consolas) with tabular numbers. Use the `.mono` class.

| Token             | Size | Use                    |
| ----------------- | ---- | ---------------------- |
| `--font-size-xs`  | 12px | Eyebrows, hints, pills |
| `--font-size-sm`  | 13px | Field labels, notices  |
| `--font-size-md`  | 14px | Body (default)         |
| `--font-size-lg`  | 16px | Card titles            |
| `--font-size-xl`  | 20px | Section titles         |
| `--font-size-2xl` | 24px | Screen titles          |

Weights: 400 body, 600 labels and buttons, 700 titles and chips.

### Spacing, radius, motion

- **Spacing:** 4px grid, `--space-1` (4px) to `--space-10` (40px).
- **Radius:** `--radius-sm` 6px (inputs), `--radius-md` 10px (buttons, nav items, notices), `--radius-lg` 14px (cards), `--radius-pill` (chips, pills, toggles).
- **Motion:** `--duration-fast` 120ms, `--duration-normal` 200ms, `--duration-slow` 600ms (only captions fading out), `--easing-standard`. Only small color/position transitions. With `prefers-reduced-motion: reduce` durations drop to 0.
- **Elevation:** a single `--shadow-sm`. Do not add more.

## Components

Reusable primitives live in [`src/components/`](../src/components). Build new screens from them; add a new primitive there (with its own CSS file) rather than styling a one-off inside a screen.

| Component          | What it is                                                                                                                                                     |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Button`           | Variants `primary` (neutral ink), `secondary`, `ghost`, `incoming`, `outgoing`. Optional icon.                                                                 |
| `Card`             | Boarding-pass surface. `direction` adds the colored stripe; `eyebrow`, `title`, `aside`.                                                                       |
| `Perforation`      | Dashed tear line with notches, to split a card in two parts.                                                                                                   |
| `Field`            | Label + control + hint wiring (ids, `aria-describedby`). Base of the inputs below.                                                                             |
| `TextField`        | Single-line text input.                                                                                                                                        |
| `SecretField`      | Password-style input with a show/hide toggle, for secrets such as the API key.                                                                                 |
| `Select`           | Native `<select>` with Ruta styling (keeps native keyboard/screen-reader behavior).                                                                            |
| `Slider`           | Range input with its formatted value next to the label; `direction` sets its color.                                                                            |
| `Toggle`           | Switch (`role="switch"` checkbox); `direction` sets its "on" color.                                                                                            |
| `SegmentedControl` | Two or three options side by side (native radio group in a fieldset); `direction` colors the chosen one, which also gets a border.                             |
| `LanguageRoute`    | The route motif: `to`, `direction`, `size`, optional `from` (omitted = auto-detected, shown as "Auto"). Announced as "Any language to Spanish".                |
| `LevelMeter`       | VU bar on a dB scale (−60 to 0 dBFS) with a peak tick (sun near clipping); `role="meter"`.                                                                     |
| `StatusPill`       | Small state label with a dot. Tones `neutral`, `incoming`, `outgoing`, `sun`, `danger`.                                                                        |
| `ShortcutField`    | Records a keyboard shortcut: click, press the combination (Esc cancels), clear button. Recording takes the `direction` color; errors under it.                 |
| `VoiceIndicator`   | Whether a running direction hears speech: an icon and "Speaking" (direction color) or "Listening" (muted), with an optional muted hint.                        |
| `Dialog`           | Modal question over the panel (title, body, actions). Focus starts on the first action and stays inside; Escape dismisses it. Use sparingly.                   |
| `Notice`           | Inline message: `info`, `success`, `warning`, `error` (errors use `role="alert"`).                                                                             |
| `PageHeader`       | Screen title and description, optional `eyebrow` (a small uppercase label) and `actions` (buttons on the right); the title receives focus after navigation.    |
| `Stepper`          | Vertical step indicator (numbered buttons, `aria-current="step"`, amber marker like the active nav item); any step can be reached by keyboard.                 |
| `DirectionBadge`   | Round icon in a direction's color: headphones on teal-soft (hear others), a microphone on coral-soft (be heard). Decorative, next to text that names the side. |
| `LogoMark`         | The app icon without its tile: a two-tone voice wave of nine bars, teal (others), sun in the middle (translation), coral (you); crisp at 28 px.                |

Icons come from `lucide-react` (ISC), imported one by one so only the icons in use are bundled. Icons next to text are decorative (`aria-hidden`).

## First-run setup

The onboarding replaces the navigation with a `Stepper` in the same sidebar, so it keeps the shell's look. It is the first thing a new user reads, so it stays short:

- Five steps. Each is a screen with a title, **one** short line under it, **one card** and Back/Next at the bottom; "Skip setup" sits at the sidebar's foot. Steps marked done show a check.
- No eyebrow + title pairs inside the cards, no paragraphs: numbered steps of one line each, a pill for a state ("Ready", "Not installed"), a `Perforation` before a side note (a tip, "Skip this step").
- No jargon: the sides are "hear others" (teal, `DirectionBadge` with headphones) and "be heard" (coral, a microphone), never "incoming/outgoing" or "direction"; the cable is a "virtual microphone".
- Button labels are a few words ("Open OpenAI", "Set a limit") and never wrap at 800 px: a row of buttons wraps as a whole instead.

| Step               | Light                                                                | Dark                                                               |
| ------------------ | -------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Welcome            | ![Welcome, light](images/onboarding/1-welcome-light.jpg)             | ![Welcome, dark](images/onboarding/1-welcome-dark.jpg)             |
| API key            | ![API key, light](images/onboarding/2-api-key-light.jpg)             | ![API key, dark](images/onboarding/2-api-key-dark.jpg)             |
| Headphones         | ![Headphones, light](images/onboarding/3-headphones-light.jpg)       | ![Headphones, dark](images/onboarding/3-headphones-dark.jpg)       |
| Virtual microphone | ![Cable found, light](images/onboarding/4-cable-found-light.jpg)     | ![Cable found, dark](images/onboarding/4-cable-found-dark.jpg)     |
| No cable yet       | ![Cable missing, light](images/onboarding/4-cable-missing-light.jpg) | ![Cable missing, dark](images/onboarding/4-cable-missing-dark.jpg) |
| Privacy and guide  | ![Privacy and guide, light](images/onboarding/5-start-light.jpg)     | ![Privacy and guide, dark](images/onboarding/5-start-dark.jpg)     |

## Captions overlay

The captions overlay (`captions.html`, `src/captions/`) is a transparent window over games and calls, so it breaks two rules on purpose: it is **always dark** (`data-theme="dark"` on its `<html>`: a dark plate with light text reads over any background), and it has a text shadow (`--shadow-caption-text`) so the text survives a light or busy background even with the plate at 0 %.

- Each direction is a plate of `--color-bg` at the chosen opacity (`color-mix`), with a left accent in its color (teal incoming, coral outgoing) and, when both are shown, a small uppercase "Others" / "You" label in that color. Text: Plus Jakarta Sans semibold at the chosen size, `--line-height-captions`, centered, the last two lines.
- Lines fade out with `--duration-slow` after a few seconds without text.
- Unlocked, it gets a dashed `--color-sun` frame, a "Drag to move" chip, a sun "Lock" pill and a corner grip; an example caption shows its size and place.

| Background | Locked                                                             | Unlocked                                                               |
| ---------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| Dark       | ![Overlay, dark, locked](images/overlay/overlay-dark-locked.jpg)   | ![Overlay, dark, unlocked](images/overlay/overlay-dark-unlocked.jpg)   |
| Light      | ![Overlay, light, locked](images/overlay/overlay-light-locked.jpg) | ![Overlay, light, unlocked](images/overlay/overlay-light-unlocked.jpg) |

Its controls live in a Settings card outside the settings form (changes apply at once, like the app language) and in a switch on Home:

| Settings                                                          | Home                                            |
| ----------------------------------------------------------------- | ----------------------------------------------- |
| ![Captions overlay settings](images/overlay/settings-overlay.jpg) | ![Home switch](images/overlay/home-overlay.jpg) |

## Layout

- App shell: fixed left sidebar (brand, navigation, version) and a scrolling content area, centered up to `--content-max-width`.
- It must fit the minimum window of **800×600**: the two route cards sit side by side on Home and stack on Settings at that size.
- Navigation is React state, no router. The active item has `aria-current="page"` and an amber marker.

## Accessibility

- Every interactive element is reachable by keyboard and shows the focus ring (`--focus-ring`).
- Never convey meaning by color alone: route cards also say "Incoming"/"Outgoing", pills carry a text label.
- Disabled actions explain why next to them (`aria-describedby`), like a Start button blocked by a missing API key.

## Language

The panel is translated into **English and Spanish**; the user picks it in Settings → App language (`System` follows the Windows display language).

- Every user-visible string — labels, hints, placeholders, `aria-label`s, empty states, notices, error texts — lives in the dictionaries in [`src/i18n/`](../src/i18n): [`en.ts`](../src/i18n/en.ts) is the source of truth, [`es.ts`](../src/i18n/es.ts) must have the same keys (a missing key fails `tsc` and a test). Add new strings in **both** languages, in the same change.
- Read them with `useT()` (`t("settings.title")`, `{name}` placeholders, `one`/`other` plurals by `count`) or `useI18n()` for `rich()` (React nodes in placeholders) and the `format` helpers. Format numbers, prices (USD) and dates with `format`, never by hand.
- Core errors arrive as `{ code, message }`: give each new code a message under `errors` and show it with `translateError()`; unknown codes fall back to the core's English message.
- Talk to the user: imperative English ("Choose your headphones"), neutral Spanish with "tú" ("Elige tus auriculares"), never voseo ("Elegí"). The first-run setup and the quick guide follow this; older screens still use Spanish infinitives ("Elegir…") and move over when they are reworded. Product terms (LiveDub Voice, OpenAI, API key, VB-CABLE) stay as they are.
- Leave room for text that grows: Spanish runs ~20–30% longer than English.
- Code, comments, commits and docs stay in English; only the dictionaries hold other languages.

## Do and don't

**Do**

- Use teal for anything incoming and coral for anything outgoing, and nothing else for those colors.
- Use tokens for every color, size, radius and duration.
- Reuse the components; extend them with a prop before writing new CSS in a screen.
- Put every new user-visible string in `src/i18n/en.ts` and `src/i18n/es.ts`.
- Check contrast when you introduce a new text/background pair, in both themes.

**Don't**

- Don't add gradients, glows, heavy shadows or decorative animation.
- Don't hard-code hex values outside `tokens.css`.
- Don't use teal or coral for generic actions (Save, Open settings) — those are neutral.
- Don't load fonts, icons or styles from a CDN, and don't add a UI framework, Tailwind or a CSS-in-JS runtime.
