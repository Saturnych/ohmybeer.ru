# CI/CD и GitHub Pages

## Пайплайн (master / cron)

```text
sync  →  notify-omb  →  deploy
```

1. **sync** — `yarn sync`, коммит `src/data` при diff (`sync-taps.yml`)
2. **notify-omb** — GET update URL omb.su, JSON `ok: true`, до 3 попыток (`notify-omb.yml`)
3. **deploy** — offline `yarn build`, artifact, GitHub Pages (`build-deploy.yml`)

Падение notify **не** красит sync и **не** блокирует deploy.

## Внешний запуск

Код триггера лежит в [`ci-cron.yml`](../.github/workflows/ci-cron.yml):

```yaml
repository_dispatch:
  types: [sync-deploy]
```

`repository_dispatch` — событие GitHub, которое приходит снаружи через API, без пуша в репозиторий и без кнопки в Actions. Тип `sync-deploy` выбран так, чтобы этот workflow не реагировал на другие внешние события.

После события выполняются sync и deploy. Job `notify-omb` пропускается:

1. `sync` обновляет данные кранов и коммитит их в `master`, если есть diff.
2. `notify-omb` не вызывается: GET на omb.su `…/update` из этого прогона мог бы снова запустить `sync-deploy` и зациклить обновление.
3. `deploy` собирает сайт из закоммиченного JSON и публикует GitHub Pages.

Cron и ручной `workflow_dispatch` этого же файла после успешного sync по-прежнему вызывают `notify-omb`. Deploy ждёт успешный sync и не ждёт ping omb.su. Прогон идёт с `master`: sync коммитит только туда.

Вызов:

```bash
curl -X POST \
  -H "Accept: application/vnd.github+json" \
  -H "Authorization: Bearer $GITHUB_TOKEN" \
  "https://api.github.com/repos/${GITHUB_REPOSITORY}/dispatches" \
  -d '{"event_type":"sync-deploy"}'
```

- `GITHUB_TOKEN` — токен вызывающей стороны с правом Contents: write. В репозитории и в секретах Actions его хранить не нужно.
- `GITHUB_REPOSITORY` — `владелец/имя` этого репозитория.
- Успешный ответ API — `204 No Content`. Это значит, что GitHub принял событие.
- Сам workflow стартует только когда `ci-cron.yml` с этим триггером уже лежит в `master`. Пока изменение в другой ветке, ответ всё равно может быть `204`, а прогон не начнётся.
- Ручной запуск из вкладки Actions по-прежнему доступен через `workflow_dispatch` у того же файла.

## Workflows

| Файл                                | Роль                                                               |
| ----------------------------------- | ------------------------------------------------------------------ |
| `ci-master.yml`                     | push в `master` / manual                                           |
| `ci-cron.yml`                       | cron `0 */3 * * *` (UTC) / manual / внешний `sync-deploy`          |
| `sync-taps.yml`                     | reusable sync + commit                                             |
| `notify-omb.yml`                    | reusable notify (отдельный job)                                    |
| `build-deploy.yml`                  | reusable build + Pages                                             |
| `retry-failed-pages.yml`            | при failure и `run_attempt < 4` повторяет прогон до трёх раз с паузами 0, 5 и 10 минут: удаляет его артефакты `github-pages` и делает `gh run rerun` целиком. Если уже есть более новый прогон cron/master, повтор пропускает. Job без checkout, поэтому задаёт `GH_REPO` |
| `ci-checks.yml`                     | `node --test test/ci/*.test.mjs` на pull request и push в `master` |
| `ci-static.yml` / `ci-redirect.yml` | ветки `static` / `redirect`                                        |

## Важные нюансы

1. Build **не** получает `PRIVATE_PRICE_*`, `PRIVATE_SUPABASE_*` и private Untappd — только PUBLIC_*. Sync читает `PRIVATE_SUPABASE_SECRET_KEY` (или `SUPABASE_SECRET_KEY`) для книги цен.
2. Sync коммитит от `github-actions[bot]`. Push бота **не** должен снова гонять sync (`ci-master` пропускает actor). На `master` sync checkout берёт текущий tip, а не SHA исходного прогона: повторный запуск иначе пушит поверх устаревшей истории и получает `rejected`. Если `master` сдвинулся уже во время job, коммит rebase’ится и пушится ещё раз.
3. `GITHUB_TOKEN` push **не** триггерит новый master workflow → cron сам деплоит после sync.
4. Concurrency group `pages`, `cancel-in-progress: true`.
5. Sync job `timeout-minutes: 4`; axios к прайсу ~15s — hung price не держит проверку часами.
6. Notify URL: `vars.OMB_UPDATE_URL` или `https://omb.su/${PUBLIC_APP_NAME}/update` — слаг не хардкодить в YAML.
7. Push в master: если sync упал, deploy всё равно публикует pushed commit (старый taps JSON). У cron при падении sync деплой не стартует.
8. Повтор упавшего cron/master: сначала удалить артефакты `github-pages` этого run, потом `gh run rerun` без `--failed`. Иначе повторная сборка кладёт второй артефакт с тем же именем, и `deploy-pages` падает. `--failed` недостаточно: deploy зависит от sync, поэтому успешный повтор sync снова собирает сайт.
9. Планировщик GitHub **не гарантирует** точные каждые 3 часа.
10. Внешний запуск описан в разделе [Внешний запуск](#внешний-запуск). У cron и у `sync-deploy` при падении sync deploy не стартует. `sync-deploy` не вызывает `notify-omb`.

## Ветки

| Ветка                 | Роль                           |
| --------------------- | ------------------------------ |
| `master`              | прод-деплой Pages              |
| `develop`             | разработка (если используется) |
| `static` / `redirect` | отдельные CI                   |

Для записи в `master` боту нужно право push (branch protection).

## Что не чинить в этом репо

- Жёсткий `Cache-Control: max-age=600` у Pages — без CDN поверх `_headers` не поможет.
