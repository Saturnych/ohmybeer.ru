# OHMYBEER.ru

yarn
—
yarn playwright
—
yarn dev

`yarn sync` refreshes `src/data/taps.json` and `src/data/search.json` from the price page and the Excel pricelist. It reads `.env.local` and `.env` (shell variables win) and prints whether each sync variable is set. It needs `PRIVATE_PRICE_URL`, `PUBLIC_UNTAPPD_API_URL`, and the Untappd client credentials. `yarn build` only renders the committed JSON and does not fetch prices. On GitHub Pages a push to `master` and the scheduled workflow both run `yarn sync`, commit `src/data` when it changed, then deploy.

For AI coding agents see **`AGENTS.md`** (also `CLAUDE.md` and `.github/copilot-instructions.md`).
