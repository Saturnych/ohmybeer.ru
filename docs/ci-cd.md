# CI/CD и GitHub Pages

## Пайплайн (master / cron)

```text
sync  →  notify-omb  →  deploy
```

1. **sync** — `yarn sync`, коммит `src/data` при diff (`sync-taps.yml`)
2. **notify-omb** — GET update URL omb.su, JSON `ok: true`, до 3 попыток (`notify-omb.yml`)
3. **deploy** — offline `yarn build`, artifact, GitHub Pages (`build-deploy.yml`)

Падение notify **не** красит sync и **не** блокирует deploy.

## Workflows

| Файл                                | Роль                                                               |
| ----------------------------------- | ------------------------------------------------------------------ |
| `ci-master.yml`                     | push в `master` / manual                                           |
| `ci-cron.yml`                       | cron `0 */3 * * *` (UTC) / manual / внешний `sync-deploy`          |
| `sync-taps.yml`                     | reusable sync + commit                                             |
| `notify-omb.yml`                    | reusable notify (отдельный job)                                    |
| `build-deploy.yml`                  | reusable build + Pages                                             |
| `retry-failed-pages.yml`            | при failure и `run_attempt < 2` → `gh run rerun --failed` один раз |
| `ci-static.yml` / `ci-redirect.yml` | ветки `static` / `redirect`                                        |

## Важные нюансы

1. Build **не** получает `PRIVATE_PRICE_*`, `PRIVATE_SUPABASE_*` и private Untappd — только PUBLIC_*. Sync читает `PRIVATE_SUPABASE_SECRET_KEY` (или `SUPABASE_SECRET_KEY`) для книги цен.
2. Sync коммитит от `github-actions[bot]`. Push бота **не** должен снова гонять sync (`ci-master` пропускает actor).
3. `GITHUB_TOKEN` push **не** триггерит новый master workflow → cron сам деплоит после sync.
4. Concurrency group `pages`, `cancel-in-progress: true`.
5. Sync job `timeout-minutes: 4`; axios к прайсу ~15s — hung price не держит проверку часами.
6. Notify URL: `vars.OMB_UPDATE_URL` или `https://omb.su/${PUBLIC_APP_NAME}/update` — слаг не хардкодить в YAML.
7. Push в master: если sync упал, deploy всё равно публикует pushed commit (старый taps JSON). У cron при падении sync деплой не стартует.
8. Планировщик GitHub **не гарантирует** точные каждые 3 часа.
9. Внешний запуск того же пайплайна (sync → notify-omb → deploy). API отвечает `204`, а workflow стартует, когда `ci-cron.yml` с этим триггером уже в `master`. Если sync падает, deploy не стартует. Токену нужно право Contents: write; в репозиторий его не класть.

```bash
curl -X POST \
  -H "Accept: application/vnd.github+json" \
  -H "Authorization: Bearer $GITHUB_TOKEN" \
  "https://api.github.com/repos/${GITHUB_REPOSITORY}/dispatches" \
  -d '{"event_type":"sync-deploy"}'
```

## Ветки

| Ветка                 | Роль                           |
| --------------------- | ------------------------------ |
| `master`              | прод-деплой Pages              |
| `develop`             | разработка (если используется) |
| `static` / `redirect` | отдельные CI                   |

Для записи в `master` боту нужно право push (branch protection).

## Что не чинить в этом репо

- Жёсткий `Cache-Control: max-age=600` у Pages — без CDN поверх `_headers` не поможет.
