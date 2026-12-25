# Модель данных

## Content collections

Определены в [`src/content.config.ts`](../src/content.config.ts).

| Коллекция   | Источник                    | Назначение                                |
| ----------- | --------------------------- | ----------------------------------------- |
| `beers`     | `src/data/beers/*.json`     | Карточки напитков                         |
| `breweries` | `src/data/breweries/*.json` | Пивоварни                                 |
| `taps`      | `src/data/taps.json`        | Текущие краны                             |
| `search`    | `src/data/search.json`      | Пишется sync’ом; страницы почти не читают |

Схемы Zod должны сохранять optional-поля вроде `raw`, `name`, `hash`, `term` — иначе они срежутся при загрузке.

У `taps` / `search` обязателен `updatedAt: string`.

## site.json

[`src/data/site.json`](../src/data/site.json) — название, адрес, часы, телефон, email, соцсети, координаты, Metrika ID, SEO.

Менять осознанно: влияет на главную, мета-теги, контакты.

## Цены

1. При sync сначала книга цен в Supabase: таблица `omb_price_book`, бар `omb_venues` со slug этого сайта.
2. Если строки нет (или БД недоступна) — fallback на Excel `src/data/rozliv.xls` (`rozliv.xlsx`, если есть, читается первым).
3. Матчинг: `src/lib/price-match.ts` (`normalizeLabel`). В `taps.json` пишется цена за литр; UI показывает половину.

## Кэш Untappd

`src/data/beers_hash/*.json` — sync дописывает новые файлы.  
Не удалять пачкой без причины.

## taps.json (логика)

Каждая запись — кран с полями пива/пивоварни, `price`, `raw`/`name`/`hash`/`term`, `updatedAt`.

Поиск по `beer_slug`: `tapsByBeerSlug()` в `src/lib/taps.ts` — не сканировать всю коллекцию в цикле на каждой странице.

## Что пишет sync

| Файл                   | Когда                   |
| ---------------------- | ----------------------- |
| `search.json`          | после Untappd / hash    |
| `taps.json`            | после цен из БД / Excel |
| `beers_hash/*`         | новые матчи             |
| иногда beers/breweries | при обогащении каталога |

Сборка сайта эти файлы только **читает**.
