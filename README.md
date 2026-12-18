# Oh, My Beer!

Статический сайт крафтового бара (Astro 7 → GitHub Pages).

```bash
yarn
yarn playwright
yarn sync          # нужны секреты (.env.local)
yarn dev           # http://localhost:3333
yarn build         # только рендер из committed JSON
```

`yarn sync` обновляет `src/data/taps.json` и `src/data/search.json` из прайса; цены берёт из Supabase `omb_price_book` (slug этого бара), иначе из Excel. `yarn build` сеть за ценами не ходит. На Pages push в `master`, cron и внешнее событие `sync-deploy` гоняют sync → notify-omb → deploy.

## Документация

- **[`docs/`](./docs/README.md)** — архитектура, sync, CI, frontend, TV, тесты
- **[`AGENTS.md`](./AGENTS.md)** — инструкции для ИИ-агентов (также `CLAUDE.md`, Copilot, `.cursor/rules`)
