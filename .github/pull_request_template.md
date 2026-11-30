<!-- Use a Conventional Commits title, for example "fix: keep the overlay on its monitor after a resolution change". -->

## What

<!-- What changed. Link the issue it fixes, if any ("Fixes #123"). -->

## Why

<!-- The problem it solves, or the decision behind it. -->

## How it was tested

<!-- Commands you ran and what you checked by hand in the app (LIVEDUB_FAKE_TRANSLATOR, a real key, which apps and devices). Screenshots for UI changes, light and dark. -->

## Checklist

- [ ] `pnpm lint` passes (TypeScript, ESLint, Prettier, `cargo fmt --check`, `cargo clippy -D warnings`)
- [ ] `pnpm test` passes (Vitest and `cargo test`), with tests for new behavior
- [ ] New or changed panel text is in `src/i18n/en.ts` **and** `src/i18n/es.ts`
- [ ] Panel UI uses the Ruta tokens and components ([docs/design.md](https://github.com/FatuKING/livedub-voice/blob/main/docs/design.md))
- [ ] `CLAUDE.md` (requirements and decisions) and the README are updated if behavior changed
- [ ] No API keys, personal data or recordings in the code, logs or screenshots
