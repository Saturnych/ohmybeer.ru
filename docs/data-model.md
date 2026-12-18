# Модель данных

## Content collections

Определены в [`src/content.config.ts`](../src/content.config.ts).

| Коллекция | Источник | Назначение |
| --------- | -------- | ---------- |
| `beers` | `src/data/beers/*.json` | Карточки напитков |
| `breweries` | `src/data/breweries/*.json` | Пивоварни |
| `taps` | `src/data/taps.json` | Текущие краны |
| `search` | `src/data/search.json` | Пишется sync’ом; страницы почти не читают |

Схемы Zod должны сохранять optional-поля вроде `raw`, `name`, `hash`, `term` — иначе они срежутся при загрузке.

У `taps` / `search` обязателен `updatedAt: string`.

## site.json

[`src/data/site.json`](../src/data/site.json) — название, адрес, часы, телефон, email, соцсети, координаты, Metrika ID, SEO.

Менять осознанно: влияет на главную, мета-теги, контакты.

## Excel прайса

- `src/data/rozliv.xlsx` / `rozliv.xls` — коммитятся.
- Матчинг цен: `src/lib/price-match.ts` (`normalizeLabel`).

## Кэш Untappd

`src/data/beers_hash/*.json` — sync дописывает новые файлы.  
Не удалять пачкой без причины.

## taps.json (логика)

Каждая запись — кран с полями пива/пивоварни, `price`, `raw`/`name`/`hash`/`term`, `updatedAt`.

Поиск по `beer_slug`: `tapsByBeerSlug()` в `src/lib/taps.ts` — не сканировать всю коллекцию в цикле на каждой странице.

## Что пишет sync

| Файл | Когда |
| ---- | ----- |
| `search.json` | после Untappd / hash |
| `taps.json` | после Excel-цен |
| `beers_hash/*` | новые матчи |
| иногда beers/breweries | при обогащении каталога |

Сборка сайта эти файлы только **читает**.
