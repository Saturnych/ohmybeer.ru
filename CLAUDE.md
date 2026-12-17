# Claude / coding agents

Следуй **`AGENTS.md`** в корне репозитория.

Кратко:

- Astro static → GitHub Pages; `yarn build` только рендерит committed JSON.
- Краны обновляет `yarn sync` (`scripts/sync-taps.ts`), не страницы и не билд.
- Цена на сайте: `Math.round(price / 2)` — не менять без просьбы.
- Не коммитить секреты; не возвращать сетевой fetch прайса в build.
