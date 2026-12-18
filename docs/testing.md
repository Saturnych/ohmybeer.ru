# Тесты и проверки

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
