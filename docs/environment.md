# Переменные окружения

Шаблон: [`.env.example`](../.env.example).  
Файлы `.env` / `.env.*` в gitignore (кроме example).

## Публичные (PUBLIC_*)

Нужны на билде (мета/сайт, страница `/untappd/`) и частично в sync.

| Ключ                          | Назначение                           |
| ----------------------------- | ------------------------------------ |
| `PUBLIC_APP_NAME`             | Имя приложения (мета, notify URL)    |
| `PUBLIC_APP_DOMAIN`           | Домен                                |
| `PUBLIC_APP_URL`              | Базовый URL сайта                    |
| `PUBLIC_UNTAPPD_API_URL`      | Untappd API base                     |
| `PUBLIC_UNTAPPD_CLIENT_ID`    | Client id (публичная страница OAuth) |
| `PUBLIC_UNTAPPD_OAUTH_URL`    | OAuth authorize URL                  |
| `PUBLIC_UNTAPPD_REDIRECT_URL` | Redirect после OAuth                 |

## Приватные (PRIVATE_*)

Только sync / e2e. **Не** передавать в job `build-deploy`.

| Ключ                            | Назначение                                             |
| ------------------------------- | ------------------------------------------------------ |
| `PRIVATE_PRICE_URL`             | HTML страница прайса кранов                            |
| `PRIVATE_PRICE_TITLE`           | Заголовок для e2e проверки прайса                      |
| `PRIVATE_UNTAPPD_AUTH_URL`      | Auth endpoint                                          |
| `PRIVATE_UNTAPPD_CLIENT_ID`     | Client id для sync API                                 |
| `PRIVATE_UNTAPPD_CLIENT_SECRET` | Secret                                                 |
| `PRIVATE_UNTAPPD_ACCESS_TOKEN`  | Access token                                           |
| `PRIVATE_SUPABASE_SECRET_KEY`   | service role для чтения `omb_price_book` при sync      |
| `PRIVATE_SUPABASE_URL`          | URL проекта; если пусто — публичный URL проекта omb.su |

## GitHub Actions

- Job `price` получает только `PRIVATE_PRICE_URL`. `PRICE_TABLE_DIR` — не секрет: каталог с уже загруженными таблицами прайса, его задаёт `sync-taps.yml`, локально не нужен.
- Sync job: `secrets: inherit` (PRIVATE + PUBLIC). Для цен из БД нужен секрет `PRIVATE_SUPABASE_SECRET_KEY` (или `SUPABASE_SECRET_KEY` / `SUPABASE_SERVICE_ROLE_KEY`).
- Deploy/build: только PUBLIC_* (OAuth-страница).
- Notify omb: `vars.OMB_UPDATE_URL` или сборка URL из `PUBLIC_APP_NAME` (слаг не хардкодить в workflow — secret scanners).
- Внешний таймер запускает `ci-sync.yml` через `workflow_dispatch` токеном с правом Actions: write; он лежит в Supabase Vault как `ohmybeer_actions_token`. Событие `repository_dispatch` с типом `sync-deploy` запускает тот же файл токеном с правом Contents: write. Токен в репозитории не хранится. Сам sync URL обновления omb.su не вызывает. Если sync нашёл новую дату прайса или дата на `master` ещё не опубликована в `/taps/feed.xml`, он запускает `ci-build.yml`, и уже эта сборка после deploy вызывает omb.su. При прежней опубликованной дате ping нет. Описание вызова — в [ci-cd.md](./ci-cd.md).

## Правила

1. Не коммитить `.env`, токены, URL прайса из секретов.
2. Не печатать значения секретов в логи, PR, issues.
3. Локально предпочтительно `.env.local`; shell-переменные имеют приоритет над файлами.
