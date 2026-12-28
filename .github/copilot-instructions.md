# GitHub Copilot — Oh, My Beer!

Follow **[`AGENTS.md`](../AGENTS.md)** at the repository root for architecture, sync vs build, GitHub Actions, env vars, and invariants.

## Must follow

- Astro **static** site on GitHub Pages. Package manager: **Yarn 1** (not pnpm/npm unless asked).
- Public files: directory **`static/`** (Astro `publicDir`), not `public/`.
- **`yarn build` / page frontmatter:** read committed JSON only — never fetch the price page or Untappd at build/render time.
- **`yarn sync`** (`scripts/sync-taps.ts`) refreshes `src/data/taps.json` / `search.json` (and beer/brewery caches when needed). In CI, job `price` in `sync-taps.yml` fetches the price page on five runners first (`yarn price`), because the price host does not answer some of them; sync uses the newest table.
- UI price and feed price: **`Math.round(price / 2)`** — do not change without an explicit request.
- Master push: **`sync` → `notify-omb` → `deploy`**. `ci-sync.yml` has no GitHub schedule: an external timer or a person starts it by dispatch, it only syncs, and it starts `ci-build.yml` when the price page has a new date or that date is not yet in the published `/taps/feed.xml`. `ci-build.yml` has no schedule either; it publishes committed JSON, then notifies. Keep notify in `notify-omb.yml`, not inside `sync-taps.yml`. With an unchanged published date nothing is published, so an external `sync-deploy` cannot loop.
- Do not commit secrets, tokens, or private price URLs. Do not log secret values.
- Tap prices: look up Supabase `omb_price_book` for this bar's venue slug first; if not found, use Excel via `src/lib/price-match.ts` (`normalizeLabel` Map). Micromatch is for Untappd search matching only.
- Self-hosted fonts in `static/fonts/` + `src/styles/fonts.css`; no Google Fonts. No `latin-ext` `@font-face` (critical-path cost).
- Badge text: dark on okay/accent/primary fills (WCAG AA).
- Public agent map: `static/llms.txt` → served as `/llms.txt`.

## Pointers

- Cursor rules: `.cursor/rules/`
- Claude / other agents: `CLAUDE.md`
- Full guide: `AGENTS.md`
