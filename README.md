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

## Внешний запуск sync и deploy

Workflow [`.github/workflows/ci-cron.yml`](./.github/workflows/ci-cron.yml) слушает `repository_dispatch` с типом `sync-deploy`. Этот запрос запускает тот же пайплайн, что и cron: сначала sync кранов, затем уведомление omb.su, затем деплой на GitHub Pages. Если sync падает, deploy не стартует.

Запрос можно отправить с любой машины, у которой есть токен GitHub с правом Contents: write. Токен в репозиторий не кладётся. `GITHUB_REPOSITORY` — это `владелец/имя` репозитория.

```bash
curl -X POST \
  -H "Accept: application/vnd.github+json" \
  -H "Authorization: Bearer $GITHUB_TOKEN" \
  "https://api.github.com/repos/${GITHUB_REPOSITORY}/dispatches" \
  -d '{"event_type":"sync-deploy"}'
```

Успешный ответ — `204`. GitHub читает workflow из `master`, поэтому событие начинает прогон только после того, как этот триггер уже в `master`. Подробности: [docs/ci-cd.md](./docs/ci-cd.md).

## Документация

- **[`docs/`](./docs/README.md)** — архитектура, sync, CI, frontend, TV, тесты
- **[`AGENTS.md`](./AGENTS.md)** — инструкции для ИИ-агентов (также `CLAUDE.md`, Copilot, `.cursor/rules`)
