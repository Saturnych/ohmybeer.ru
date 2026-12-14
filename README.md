# OHMYBEER.ru

yarn
—
yarn playwright
—
yarn dev

`yarn sync` refreshes `src/data/taps.json` and `src/data/search.json` from the price page and the Excel pricelist. It needs `PRIVATE_PRICE_URL`, `PUBLIC_UNTAPPD_API_URL`, and the Untappd client credentials. `yarn build` only renders the committed JSON and does not fetch prices. On GitHub Pages the scheduled workflow runs `yarn sync`, commits `src/data` when it changed, then deploys. A push to `master` only builds.
