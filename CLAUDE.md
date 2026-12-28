# Claude / coding agents

**Source of truth:** [`AGENTS.md`](./AGENTS.md) at the repository root. Read it before changing code, CI, or tap data.

Also see:

- [`docs/`](./docs/README.md) — human-readable project guides
- [`.github/copilot-instructions.md`](./.github/copilot-instructions.md) — GitHub Copilot
- [`.cursor/rules/`](./.cursor/rules/) — Cursor project rules
- [`static/llms.txt`](./static/llms.txt) — public `/llms.txt` for site agents (PageSpeed Agentic Browsing)

## Stack

- Astro 7 **static** → GitHub Pages (`yarn build` → `dist/`)
- Yarn 1 + Node `>=24.22.1` (`engine-strict`)
- Public assets live in `static/` (`publicDir`), not `public/`

## Critical invariants

1. **`yarn build` does not fetch taps.** It only renders committed `src/data/*.json`.
2. Refresh taps with **`yarn sync`** (`scripts/sync-taps.ts`) when secrets are available. In CI, five runners fetch the price page first (`yarn price`), because the price host does not answer some of them.
3. Displayed price is **`Math.round(price / 2)`** (half-pour). Do not “fix” without an explicit ask.
4. Sync prices: Supabase `omb_price_book` (this bar's venue slug) first, Excel if the row is missing. Secret: `PRIVATE_SUPABASE_SECRET_KEY`.
5. Never commit secrets, `.env`, or private price/Untappd URLs.
6. Do not put price/Untappd network fetches back into Astro page frontmatter or the build.
7. Master push: **`sync` → `notify-omb` → `deploy`**. `ci-sync.yml` has no GitHub schedule: an external timer or a person starts it by dispatch, it only syncs, and it starts `ci-build.yml` when the price page has a new date or that date is not yet in the published `/taps/feed.xml`. `ci-build.yml` has no schedule either; it publishes committed JSON, then notifies. Notify failure must not block an already finished deploy. With an unchanged published date nothing is published, so `sync-deploy` cannot loop.
8. Prefer small PRs; agent branches `cursor/<name>-3853` when that convention applies.

## Commands

```bash
yarn
yarn sync          # needs PRIVATE_* / PUBLIC_UNTAPPD_* secrets
yarn dev           # http://localhost:3333
yarn build         # offline render from JSON
yarn run check     # tsc --noEmit
yarn test          # Playwright
```

## When editing docs

If sync/CI/data contracts change, update `AGENTS.md` and keep `CLAUDE.md` / Copilot / Cursor rules aligned (short pointers + invariants, not a second full copy).
