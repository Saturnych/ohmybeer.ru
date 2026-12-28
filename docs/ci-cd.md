# CI/CD и GitHub Pages

## Пайплайн

Push в `master` по-прежнему делает sync, notify и deploy.

Краны и сборка запускаются отдельно:

1. **По внешнему запуску** — `ci-sync.yml` проверяет прайс и коммитит `src/data`, если есть diff. Если у прайса новая дата или эта дата ещё не опубликована, сразу запускает `ci-build.yml`. Сам он ничего не публикует. Расписания GitHub у него нет: запуски по нему опаздывали и пропускались. Упавший sync повторяется до трёх раз. Если после повторов sync так и не прошёл, на сайте остаются прежние краны, а следующий запуск таймера пробует снова.
2. **Сразу после sync с новой или ещё не опубликованной датой прайса** — `ci-build.yml`. Расписания у него тоже нет. Он собирает текущий `master` и публикует GitHub Pages, без sync. После успешного deploy вызывается `notify-omb`.

Шаги:

1. **sync** — пять runner'ов одновременно загружают прайс, затем `yarn sync` и коммит `src/data` при diff (`sync-taps.yml`, см. [Загрузка прайса](#загрузка-прайса))
2. **notify-omb** — GET update URL omb.su, JSON `ok: true`, до 3 попыток (`notify-omb.yml`)
3. **deploy** — offline `yarn build`, artifact, GitHub Pages (`build-deploy.yml`)

На push в `master` порядок такой: sync → notify-omb → deploy. `ci-sync.yml` делает только sync и при новой или ещё не опубликованной дате прайса запускает `ci-build.yml`. Сборка идёт как deploy → notify-omb.

Падение notify **не** красит sync и **не** блокирует уже идущий deploy.

## Загрузка прайса

Сервер прайса отвечает не всем runner'ам GitHub. С 13 по 28 декабря 2026 года прайс загрузили все runner'ы в AWS (39 из 39), а в Azure запрос завис примерно у четырёх из десяти. Облако для `ubuntu-latest` выбирает GitHub, указать его в workflow нельзя. Второй запрос с того же runner'а не помог ни разу.

Поэтому в `sync-taps.yml` два job:

1. **`price`** — пять runner'ов одновременно выполняют `yarn price`: загружают страницу, разбирают её и сохраняют краны в артефакт `price-table-<попытка>-<номер>`. Сбой отдельного runner'а ожидаем и не делает прогон красным.
2. **`sync`** — скачивает эти артефакты, берёт таблицу с самой новой датой и выполняет `yarn sync`. Если не ответили все пять, `yarn sync` загружает прайс сам. Прогон падает, только если не вышло и это; дальше работает `retry-failed-pages.yml`.

В артефакте лежат только разобранные краны, те же данные, что sync коммитит в `src/data`. Исходную страницу туда не кладём: репозиторий публичный, а в ней может быть адрес из `PRIVATE_PRICE_URL`. Артефакты хранятся один день.

Это обходит блокировку, но не снимает её. Если сервер прайса не отвечает никому, sync упадёт, как и раньше.

## Таймер

Внешний таймер — задание `pg_cron` в Supabase, в том же проекте, где лежит книга цен `omb_price_book`.

| Параметр   | Значение                                                            |
| ---------- | ------------------------------------------------------------------- |
| Задание    | `ohmybeer-sync-deploy`                                              |
| Расписание | `0 * * * *` — в 0 минут каждого часа, часовой пояс `pg_cron` GMT     |
| Запрос     | `pg_net`: `workflow_dispatch` для `ci-sync.yml` на `master`         |
| Токен      | секрет Vault `ohmybeer_actions_token`, GitHub, право Actions: write |

Задание создаёт SQL из [`supabase/ohmybeer-sync-cron.sql`](../supabase/ohmybeer-sync-cron.sql). Его выполняют в SQL Editor того же проекта Supabase. Повторный запуск обновляет расписание и текст задания. Токен в этот файл не входит. <!-- pragma: allowlist secret -->

Проверить или выключить — там же:

```sql
-- последние срабатывания
select start_time, status, return_message
from cron.job_run_details order by start_time desc limit 10;

-- ответы GitHub: 204 — запуск принят, 401 — токен истёк или отозван
select created, status_code, error_msg
from net._http_response order by created desc limit 10;

-- выключить
select cron.unschedule('ohmybeer-sync-deploy');
```

### Токен в Vault

Токен GitHub хранится только в Vault, секрет `ohmybeer_actions_token`. В репозиторий, в SQL-файл и в логи его не записывают. <!-- pragma: allowlist secret -->

1. На GitHub создайте fine-grained token только для `Saturnych/ohmybeer.ru`. Право репозитория: Actions — Read and write. Этого хватает для `workflow_dispatch` у `ci-sync.yml`. <!-- pragma: allowlist secret -->
2. В SQL Editor проекта Supabase сохраните токен. Подставьте значение вместо `ВСТАВЬТЕ_ТОКЕН` и сразу очистите историю запроса, если редактор её хранит.

Если секрета ещё нет:

```sql
select vault.create_secret(
  'ВСТАВЬТЕ_ТОКЕН',
  'ohmybeer_actions_token', -- pragma: allowlist secret
  'GitHub token, Actions write, workflow_dispatch ci-sync.yml'
);
```

Если секрет уже есть, обновите его:

```sql
select vault.update_secret(
  (select id from vault.secrets where name = 'ohmybeer_actions_token'), -- pragma: allowlist secret
  'ВСТАВЬТЕ_ТОКЕН'
);
```

Проверка без чтения значения:

```sql
select name, updated_at
from vault.secrets
where name = 'ohmybeer_actions_token'; -- pragma: allowlist secret
```

- Когда токен истечёт, краны перестанут обновляться. Новый токен записывается в тот же секрет.
- Если секрета нет, задание завершается без ошибки, но запрос не отправляет.
- При переименовании `ci-sync.yml` нужно поменять URL и в задании.

## Внешний запуск

Внешний таймер запускает [`ci-sync.yml`](../.github/workflows/ci-sync.yml) через `workflow_dispatch`. Токену хватает права Actions: write:

```bash
curl -X POST \
  -H "Accept: application/vnd.github+json" \
  -H "Authorization: Bearer $GITHUB_TOKEN" \
  "https://api.github.com/repos/${GITHUB_REPOSITORY}/actions/workflows/ci-sync.yml/dispatches" \
  -d '{"ref":"master"}'
```

Тот же файл слушает и внешнее событие:

```yaml
repository_dispatch:
  types: [sync-deploy]
```

`repository_dispatch` — событие GitHub, которое приходит снаружи через API, без пуша в репозиторий и без кнопки в Actions. Тип `sync-deploy` выбран так, чтобы этот workflow не реагировал на другие внешние события.

После события, как и после `workflow_dispatch`:

1. `sync` обновляет данные кранов и коммитит их в `master`, если есть diff.
2. Если `updatedAt` прайса отличается от даты в `master`, job `start-build` запускает `ci-build.yml`: deploy, затем `notify-omb`. Он же сверяет дату с опубликованным `/taps/feed.xml`: если прошлая сборка не дошла до сайта, следующий sync запустит её снова.
3. Если дата прежняя и уже опубликована, публикации нет. Поэтому встречный `sync-deploy` от omb.su обновление не зациклит. Правки без новой даты (например, цены из Supabase) попадут в `master`, а на сайт — со следующей сборкой или push.

Чтобы опубликовать сайт без новой даты, запустите вручную `ci-build.yml`. Прогон `ci-sync.yml` идёт с `master`: sync коммитит только туда.

Вызов события:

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
- Сам workflow стартует только когда `ci-sync.yml` с этим триггером уже лежит в `master`. Пока изменение в другой ветке, ответ всё равно может быть `204`, а прогон не начнётся.
- Ручной запуск из вкладки Actions по-прежнему доступен через `workflow_dispatch` у того же файла.

## Workflows

| Файл                                | Роль                                                               |
| ----------------------------------- | ------------------------------------------------------------------ |
| `ci-master.yml`                     | push в `master` / manual: sync → notify-omb → deploy               |
| `ci-sync.yml`                       | `workflow_dispatch` (таймер, manual) и `sync-deploy`: sync; при новой или ещё не опубликованной дате прайса запускает `ci-build.yml` |
| `ci-build.yml`                      | без расписания: запуск из `ci-sync.yml` или manual. Build текущего `master`, затем notify |
| `sync-taps.yml`                     | reusable: job `price` (прайс с пяти runner'ов), затем sync + commit |
| `notify-omb.yml`                    | reusable notify (отдельный job)                                    |
| `build-deploy.yml`                  | reusable build + Pages                                             |
| `retry-failed-pages.yml`            | при failure sync/build/master и `run_attempt < 4` повторяет прогон до трёх раз с паузами 0, 5 и 10 минут: удаляет его артефакты `github-pages` и делает `gh run rerun` целиком. Более новый sync не отменяет повтор deploy, и наоборот. Job без checkout, поэтому задаёт `GH_REPO` |
| `ci-checks.yml`                     | `node --test test/ci/*.test.mjs` на pull request и push в `master` |

## Важные нюансы

1. Build **не** получает `PRIVATE_PRICE_*`, `PRIVATE_SUPABASE_*` и private Untappd — только PUBLIC_*. Sync читает `PRIVATE_SUPABASE_SECRET_KEY` (или `SUPABASE_SECRET_KEY`) для книги цен.
2. Sync коммитит от `github-actions[bot]`. Push бота **не** должен снова гонять sync (`ci-master` пропускает actor). На `master` sync checkout берёт текущий tip, а не SHA исходного прогона: повторный запуск иначе пушит поверх устаревшей истории и получает `rejected`. Если `master` сдвинулся уже во время job, коммит rebase’ится и пушится ещё раз.
3. `GITHUB_TOKEN` push **не** триггерит новый master workflow. Исключение — `workflow_dispatch`: так `ci-sync.yml` запускает `ci-build.yml` (нужно право `actions: write`).
4. Deploy использует concurrency group `pages`, `cancel-in-progress: true`. `ci-sync.yml` не публикует и использует группу `sync-taps` без отмены: иначе прогон может прерваться между коммитом и запуском сборки.
5. Job `price` `timeout-minutes: 3`, job `sync` `timeout-minutes: 4`; axios к прайсу ~15s — hung price не держит проверку часами.
6. Notify URL: `vars.OMB_UPDATE_URL` или `https://omb.su/${PUBLIC_APP_NAME}/update` — слаг не хардкодить в YAML.
7. Push в master: если sync упал, deploy всё равно публикует pushed commit (старый taps JSON). `ci-sync.yml` при падении sync сборку не запускает.
8. Повтор упавшего sync/build/master: сначала удалить артефакты `github-pages` этого run, потом `gh run rerun` без `--failed`. На master и в `ci-build.yml` повторная сборка иначе кладёт второй артефакт с тем же именем, и `deploy-pages` падает. `--failed` для master недостаточно: deploy зависит от sync, поэтому успешный повтор sync снова собирает сайт. Повтор `ci-sync.yml` заново синхронизирует краны и при необходимости снова запускает сборку.
9. Планировщик GitHub задерживает и пропускает запуски, поэтому расписания нет ни у `ci-sync.yml`, ни у `ci-build.yml`.
10. Внешний запуск описан в разделе [Внешний запуск](#внешний-запуск). При падении sync или уже опубликованной дате прайса `sync-deploy` ничего не публикует. Таймер — в разделе [Таймер](#таймер).

## Ветки

| Ветка                 | Роль                           |
| --------------------- | ------------------------------ |
| `master`              | прод-деплой Pages              |
| `develop`             | разработка (если используется) |
| `static` / `redirect` | отдельные ветки; свои копии `ci-static.yml` и `ci-redirect.yml` лежат на них, на `master` этих workflow нет |

Для записи в `master` боту нужно право push (branch protection).

## Что не чинить в этом репо

- Жёсткий `Cache-Control: max-age=600` у Pages — без CDN поверх `_headers` не поможет.
