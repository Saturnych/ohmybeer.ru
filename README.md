# Oh, My Beer!

Статический сайт крафтового бара (Astro 7 → GitHub Pages).

```bash
yarn
yarn playwright
yarn sync          # нужны секреты (.env.local)
yarn dev           # http://localhost:3333
yarn build         # только рендер из committed JSON
```

`yarn sync` обновляет `src/data/taps.json` и `src/data/search.json` из прайса (в CI страницу загружают сразу пять runner'ов: части из них сервер прайса не отвечает); цены берёт из Supabase `omb_price_book` (slug этого бара), иначе из Excel. `yarn build` сеть за ценами не ходит. На Pages push в `master` гоняет sync → notify-omb → deploy. Краны обновляет `ci-sync.yml`: его запускает внешний таймер или человек, расписания GitHub у него нет. Если у прайса новая дата или эта дата ещё не опубликована, он сразу запускает `ci-build.yml`, который собирает сайт и пингует omb.su. Своего расписания у `ci-build.yml` нет.

## Внешний запуск sync и deploy

Таймер — задание `ohmybeer-sync-deploy` в Supabase, срабатывает в 0 минут каждого часа. SQL задания, токен Vault и проверка: [docs/ci-cd.md](./docs/ci-cd.md#таймер). <!-- pragma: allowlist secret -->

Внешний таймер запускает [`.github/workflows/ci-sync.yml`](./.github/workflows/ci-sync.yml) через `workflow_dispatch` токеном с правом Actions: write:

```bash
curl -X POST \
  -H "Accept: application/vnd.github+json" \
  -H "Authorization: Bearer $GITHUB_TOKEN" \
  "https://api.github.com/repos/${GITHUB_REPOSITORY}/actions/workflows/ci-sync.yml/dispatches" \
  -d '{"ref":"master"}'
```

Тот же файл слушает `repository_dispatch` с типом `sync-deploy`. Этот запрос, как и `workflow_dispatch`, обновляет краны. Если у прайса новая дата или дата ещё не опубликована, сразу запускается `ci-build.yml`: он деплоит GitHub Pages и пингует omb.su. Если опубликованная дата прежняя, публикации нет, поэтому встречный вызов от omb.su не зациклится. Если sync падает после повторов, на сайте остаются прежние краны до следующего запуска.

Событие `sync-deploy` можно отправить токеном GitHub с правом Contents: write. Токен в репозиторий не кладётся. `GITHUB_REPOSITORY` — это `владелец/имя` репозитория.

```bash
curl -X POST \
  -H "Accept: application/vnd.github+json" \
  -H "Authorization: Bearer $GITHUB_TOKEN" \
  "https://api.github.com/repos/${GITHUB_REPOSITORY}/dispatches" \
  -d '{"event_type":"sync-deploy"}'
```

Успешный ответ обоих вызовов — `204`. GitHub читает workflow из `master`, поэтому запуск начинается только после того, как этот триггер уже в `master`. Подробности: [docs/ci-cd.md](./docs/ci-cd.md).

## Документация

- **[`docs/`](./docs/README.md)** — архитектура, sync, CI, frontend, TV, тесты
- **[`AGENTS.md`](./AGENTS.md)** — инструкции для ИИ-агентов (также `CLAUDE.md`, Copilot, `.cursor/rules`)
