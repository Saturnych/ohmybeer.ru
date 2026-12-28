# Тесты и проверки

## CI-контракты

```bash
yarn test:ci
# или
node --test test/ci/*.test.mjs
```

Без секретов и браузера. Проверяет workflow sync/retry: загрузку прайса с пяти runner'ов и выбор таблицы с самой новой датой, checkout текущего `master`, rebase при отказе push, запуск `ci-sync.yml` только через dispatch, запуск сборки только при новой или ещё не опубликованной дате прайса, отсутствие расписания у сборки, удаление артефактов `github-pages`, повтор всего прогона и пропуск, если уже есть более новый прогон того же рода. Отдельно сверяет SQL таймера Supabase: расписание `0 * * * *`, секрет Vault и вызов `ci-sync.yml`, без самого токена. На pull request и push в `master` это гоняет `ci-checks.yml`.

## Typecheck

```bash
yarn run check   # tsc --noEmit
```

Запускать перед PR при изменениях TS/Astro.

## Playwright

```bash
yarn playwright   # установить браузеры (один раз)
yarn test
```

- Спека: `test/e2e/main.test.ts`
- Проверяет внешнюю price page — нужны env (`PRIVATE_PRICE_URL`, `PRIVATE_PRICE_TITLE`, …)

## Сборка

```bash
yarn build
# или без sync-секретов:
env -u PRIVATE_PRICE_URL yarn build
```

Ожидание: 200+ страниц в `dist/`, включая `dist/llms.txt`.

## Что не коммитить

`dist/`, `node_modules/`, `.astro/`, артефакты Playwright, `.env*`.

## Ручные проверки UI

- `/taps/` — дата обновления, цены, бейджи (контраст)
- `/tv/` — сетка на полном экране
- Главная — контакты; карта Яндекса появляется после «Показать карту», до нажатия запроса к `map-widget` нет
- Mobile + desktop viewport
