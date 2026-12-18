# Фиды и машинные карты

## YML: `/taps/feed.xml`

- Генератор: `src/pages/taps/feed.xml.ts`
- Каталог кранов для агрегаторов
- Дата каталога берётся из `updatedAt` кранов
- Цена в фиде — та же half-pour логика, что в UI

## llms.txt: `/llms.txt`

- Источник: `static/llms.txt` → копируется в `dist/` при `yarn build`
- Краткая карта сайта для ИИ-агентов / Agentic Browsing
- Ссылки **относительные** (`/taps/` и т.д.): абсолютный домен приложения блокируется commit secret scanner (`PUBLIC_APP_*`)
- При смене публичной структуры сайта — обновлять вместе с `AGENTS.md`

## Sitemap

`@astrojs/sitemap`: исключает `/untappd/` и `/tv/`.
