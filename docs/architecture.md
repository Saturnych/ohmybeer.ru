# Архитектура

## Обзор

Статический сайт бара **Oh, My Beer!** (Astro 7, `output: 'static'`).

```text
PRIVATE_PRICE_URL ──► yarn sync ──► src/data/*.json (git)
                                      │
                                      ▼
                              yarn build (offline)
                                      │
                                      ▼
                              dist/ → GitHub Pages
```

**Важно:** `yarn build` и frontmatter страниц **не** ходят в сеть за прайсом или Untappd. Они только читают уже закоммиченные JSON.

## Стек

| Слой           | Технология                     |
| -------------- | ------------------------------ |
| Фреймворк      | Astro 7 (static)               |
| Язык           | TypeScript                     |
| Пакеты         | Yarn 1 (`yarn.lock` v1)        |
| Node           | `>=24.22.1` (`engine-strict`)  |
| Хостинг        | GitHub Pages                   |
| E2E            | Playwright                     |
| Парсинг прайса | cheerio + axios                |
| Excel цен      | `node-xlsx` + `price-match.ts` |

## Страницы

| URL                                 | Назначение                                |
| ----------------------------------- | ----------------------------------------- |
| `/`                                 | Главная: шапка, адрес, часы, контакты     |
| `/taps/`                            | Список кранов                             |
| `/tv/`                              | Полноэкранная сетка для ТВ (не в sitemap) |
| `/taps/feed.xml`                    | YML-каталог для агрегаторов               |
| `/beers/`, `/beers/[slug]/`         | Каталог и карточка пива                   |
| `/breweries/`, `/breweries/[slug]/` | Пивоварни                                 |
| `/untappd/`                         | OAuth-ссылка Untappd                      |
| `/llms.txt`                         | Карта сайта для LLM (`static/llms.txt`)   |
| `/beers` → `/taps`                  | redirect в `astro.config.ts`              |

## Каталоги

| Путь                              | Роль                                                          |
| --------------------------------- | ------------------------------------------------------------- |
| `src/pages/`                      | Маршруты Astro                                                |
| `src/components/`, `src/layouts/` | UI                                                            |
| `src/lib/`                        | Sync, матчинг, утилиты                                        |
| `src/data/`                       | JSON коллекций + Excel + site.json                            |
| `src/styles/`                     | CSS (в т.ч. шрифты)                                           |
| `static/`                         | `publicDir` (шрифты, ассеты, robots, llms.txt) — не `public/` |
| `scripts/`                        | `sync-taps.ts`, `fetch-price.ts` (загрузка прайса в CI)       |
| `.github/workflows/`              | CI/CD                                                         |

## Алиасы импорта

В Astro/TS: `$/*`, `~/*`, `@/*` → `src/*`.

В Node-скриптах (tsx): только **относительные пути с `.ts`** — алиас `$/` не работает.

Env: `src/lib/runtime-env.ts` (Astro `import.meta.env` + `process.env`).

## Ключевые модули

```text
scripts/sync-taps.ts     оркестрация sync
scripts/fetch-price.ts   загрузка прайса в файл для sync (CI)
src/lib/price.ts         HTML прайса
src/lib/price-table.ts   таблица прайса в файле: запись и выбор самой новой
src/lib/price-book.ts    Supabase omb_price_book (slug этого бара)
src/lib/price-match.ts   матчинг цен: БД, иначе Excel
src/lib/search.ts        Untappd / beers_hash
src/lib/taps.ts          Map beer_slug → tap
src/lib/cheerio.ts       разбор таблицы прайса + updatedAt
src/lib/screen.ts        формат цены для UI (half-pour)
src/lib/utils.ts         formatTapUpdatedAt и пр.
src/content.config.ts    Zod + loaders коллекций
```

См. также: [sync.md](./sync.md), [data-model.md](./data-model.md), [ci-cd.md](./ci-cd.md).
