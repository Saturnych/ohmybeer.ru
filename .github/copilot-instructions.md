Follow **`AGENTS.md`** at the repository root for architecture, sync vs build, GitHub Actions, env vars, and project invariants.

Do not fetch the price page or Untappd during `yarn build` or Astro page render. Use `yarn sync` to refresh `src/data`. Keep displayed prices as `Math.round(price / 2)`.
