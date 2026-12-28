# AGENTS.md — Oh, My Beer!

Инструкции для ИИ-агентов, работающих с репозиторием. Читать перед изменениями кода, CI или данных кранов.

**Пакет документации агентов (источник истины — этот файл):**

| Файл                              | Для кого                                             |
| --------------------------------- | ---------------------------------------------------- |
| `AGENTS.md`                       | Все агенты (полная карта)                            |
| `CLAUDE.md`                       | Claude Code / совместимые агенты (краткий указатель) |
| `.github/copilot-instructions.md` | GitHub Copilot                                       |
| `.cursor/rules/*.mdc`             | Cursor (alwaysApply + globs)                         |
| `static/llms.txt`                 | Публичный `/llms.txt` для агентов, читающих сайт     |

Человекочитаемые гайды проекта: **[`docs/`](./docs/README.md)** (архитектура, sync, CI, frontend, …). При смене контрактов обновлять и `docs/`, и этот файл.

## Что это

Статический сайт крафтового бара **Oh, My Beer!** (Москва): меню кранов, карточки пива и пивоварен, контакты, YML-фид.

- Прод: GitHub Pages (домен в `CNAME` / `PUBLIC_APP_DOMAIN`)
- Рендер: только на стороне GitHub Actions (`yarn build` → `dist/`)
- Стек: Astro 7 (static), TypeScript, Yarn 1, Node `>=24.22.1`
- Пакетный менеджер: Yarn 1 (`yarn.lock` v1). Не переключать на pnpm/npm без явной просьбы.

## Быстрый старт

```bash
yarn
yarn playwright          # браузеры для e2e
yarn sync                # обновить краны (нужны секреты)
yarn dev                 # http://localhost:3333
yarn build               # только рендер из committed JSON
yarn run check           # tsc --noEmit (не путать с yarn check = integrity)
yarn test:ci             # проверки workflow, без секретов
yarn test                # Playwright
```

Локальный Node: строго `>=24.22.1` (`.npmrc` → `engine-strict=true`, `ignore-scripts=true`).

## Архитектура

### Страницы (`src/pages/`)

| URL                                 | Назначение                                                                               |
| ----------------------------------- | ---------------------------------------------------------------------------------------- |
| `/`                                 | Главная (header, location, contacts)                                                     |
| `/taps/`                            | Список кранов из content collection                                                      |
| `/tv/`                              | Сетка кранов на весь телевизор, без шапки. Те же данные, что `/taps/`. В карте сайта нет |
| `/taps/feed.xml`                    | YML-каталог для агрегаторов                                                              |
| `/beers/`, `/beers/[slug]/`         | Каталог и карточка пива                                                                  |
| `/breweries/`, `/breweries/[slug]/` | Пивоварни                                                                                |
| `/untappd/`                         | OAuth-ссылка Untappd (публичные env на билде)                                            |
| `/llms.txt`                         | Карта сайта для LLM (`static/llms.txt`)                                                  |
| `/beers` → `/taps`                  | redirect в `astro.config.ts`                                                             |

Алиасы импорта: `$/*`, `~/*`, `@/*` → `./src/*` (`tsconfig.json`).  
Статика: каталог `static/` (= `publicDir`), не `public/`.

### Content collections (`src/content.config.ts`)

- `beers` — JSON в `src/data/beers/`
- `breweries` — JSON в `src/data/breweries/`
- `taps` — файл `src/data/taps.json`
- `search` — файл `src/data/search.json` (пишется sync’ом; страницы его почти не читают)

Схема `taps`/`search` должна сохранять поля вроде `raw`, `name`, `hash`, `term` (optional), иначе Zod их срежет.

### Данные бара

`src/data/site.json` — название, адрес, часы, соцсети, Metrika ID, SEO. Менять осознанно.

Цены при sync: сначала Supabase `omb_price_book` (slug бара этого сайта), если нет строки — Excel `src/data/rozliv.xls` (коммитится; `rozliv.xlsx`, если есть, читается первым).

Кэш матчинга Untappd: `src/data/beers_hash/*.json` — sync дописывает новые файлы, не удалять пачкой без причины.

## Sync vs build (важно)

**`yarn build` / Astro pages не ходят в сеть за кранами.** Они только читают уже закоммиченный `src/data/taps.json`.

Обновление кранов — отдельный процесс:

```text
yarn sync  →  scripts/sync-taps.ts (tsx)
  1. HTML прайса (PRIVATE_PRICE_URL); в CI — таблица из PRICE_TABLE_DIR, если она есть
  2. обогащение Untappd / локальный beers_hash
  3. запись search.json
  4. цены: БД omb_price_book (slug бара), иначе Excel (normalizeLabel Map, не micromatch)
  5. запись taps.json
```

Правила выхода sync:

| Ситуация                | Код | Файлы      |
| ----------------------- | --- | ---------- |
| Нет `PRIVATE_PRICE_URL` | 0   | не трогает |
| URL есть, кранов 0      | 1   | не трогает |
| В прайсе нет даты       | 1   | не трогает |
| Успех                   | 0   | пишет JSON |

Локально sync читает `.env.local`, затем `.env` (уже заданные в shell/CI **не** перезаписываются). Печатает `set`/`empty` по ключам, **не значения**.

Отображаемая цена на сайте и в фиде: `Math.round(price / 2)` (полпорции). **Не менять** без явной просьбы владельца.

Поиск крана по `beer_slug`: `src/lib/taps.ts` → `tapsByBeerSlug()` (мемоизированная Map). Не сканировать всю коллекцию в цикле на каждой странице.

Node-скрипты, импортирующие `src/lib/*`, должны использовать **относительные пути с `.ts`** (tsx / strip-types). Алиас `$/` в plain Node не работает. Env: `src/lib/runtime-env.ts` (Astro `import.meta.env` + `process.env`).

## Переменные окружения

Шаблон: `.env.example`. Файлы `.env` / `.env.*` в gitignore (кроме example).

| Ключ                  | Где нужен                           |
| --------------------- | ----------------------------------- |
| `PRIVATE_PRICE_URL`   | sync, e2e price test                |
| `PRIVATE_PRICE_TITLE` | e2e                                 |
| `PUBLIC_UNTAPPD_*`    | sync + страница `/untappd` на билде |
| `PRIVATE_UNTAPPD_*`   | sync (API)                          |
| `PRIVATE_SUPABASE_*`  | sync: книга цен `omb_price_book`    |
| `PUBLIC_APP_*`        | билд (мета/сайт)                    |

В Actions секреты не логировать. В коммиты не класть `.env`, токены, URL прайса из секретов.

## GitHub Actions / Pages

Workflows в `.github/workflows/`:

| Файл                                | Роль                                                                           |
| ----------------------------------- | ------------------------------------------------------------------------------ |
| `ci-master.yml`                     | push в `master` / manual → sync → notify-omb → deploy                          |
| `ci-sync.yml`                       | без расписания GitHub. `workflow_dispatch` (внешний таймер, manual) и `repository_dispatch` `sync-deploy` → sync; при новой или ещё не опубликованной дате прайса запускает `ci-build.yml` |
| `ci-build.yml`                      | без расписания: запуск из `ci-sync.yml` или manual → build текущего `master` → notify-omb |
| `sync-taps.yml`                     | reusable: job `price` (прайс с пяти runner'ов одновременно), затем `yarn sync`, коммит `src/data` при diff |
| `notify-omb.yml`                    | reusable: GET omb.su update (`ok:true`, до 3 попыток); отдельный job           |
| `build-deploy.yml`                  | reusable: offline `yarn build`, upload artifact, deploy Pages                  |
| `ci-checks.yml`                     | `node --test test/ci/*.test.mjs` на pull request и push в `master`             |
| `retry-failed-pages.yml`            | при failure sync/build/master и `run_attempt < 4` повторяет прогон до трёх раз с паузами 0, 5 и 10 минут: удаляет его артефакты `github-pages` и делает `gh run rerun` целиком; более новый sync не отменяет повтор deploy, и наоборот; job без checkout, нужен `GH_REPO` |

Важные нюансы:

1. **Build не получает** `PRIVATE_PRICE_*` и private Untappd — только PUBLIC_* для OAuth-страницы.
2. Sync коммитит от `github-actions[bot]`. Push бота **не** должен снова гонять sync (`ci-master` пропускает actor `github-actions[bot]`). На `master` sync делает checkout текущего tip и при отказе push rebase’ит коммит кранов: повтор workflow со старого SHA иначе падает на `git push`.
3. GITHUB_TOKEN push **не** триггерит новый master workflow. Исключение — `workflow_dispatch`: так `ci-sync.yml` запускает `ci-build.yml` (`actions: write`).
4. Deploy: concurrency group `pages`, `cancel-in-progress: true`. `ci-sync.yml`: группа `sync-taps` без отмены, чтобы не прервать его между коммитом и запуском сборки.
5. Deploy: один attempt в job; повтор — через `retry-failed-pages.yml` (сначала удалить артефакты `github-pages` этого run, затем полный `gh run rerun`, не `--failed`). Job `price` `timeout-minutes: 3`, sync job `timeout-minutes: 4`, axios к прайсу `timeout: 15s`, чтобы hung price не держал проверку часами.
6. Push в `master`: `sync` → `notify-omb` → `deploy`. `ci-sync.yml`: `sync` → `start-build` (только если `updatedAt` прайса новый или ещё не опубликован в `/taps/feed.xml`). `ci-build.yml`: `deploy` → `notify-omb`. Падение notify не блокирует уже прошедший deploy.
7. `notify-omb`: GET omb.su `…/update` (URL = `vars.OMB_UPDATE_URL` или `https://omb.su/${PUBLIC_APP_NAME}/update`), успех = JSON `ok: true` (до 3 попыток).
8. При пуше в master: если sync упал, deploy всё равно публикует pushed commit (старый taps JSON). `ci-sync.yml` при падении sync ничего не публикует; после трёх повторов это допустимо.
9. Планировщик GitHub задерживает и пропускает запуски, поэтому расписания нет ни у `ci-sync.yml`, ни у `ci-build.yml`.
10. Внешний таймер — задание `pg_cron` `ohmybeer-sync-deploy` в Supabase, в 0 минут каждого часа (`0 * * * *`, GMT), токен в Vault `ohmybeer_actions_token`. SQL задания: [`supabase/ohmybeer-sync-cron.sql`](./supabase/ohmybeer-sync-cron.sql). Как положить токен в Vault: [`docs/ci-cd.md`](./docs/ci-cd.md#таймер). <!-- pragma: allowlist secret --> При переименовании `ci-sync.yml` поменять URL и там. Запрос: `POST /repos/$GITHUB_REPOSITORY/actions/workflows/ci-sync.yml/dispatches` с `{"ref":"master"}` (токен с Actions: write). Событие `sync-deploy`: `POST /repos/$GITHUB_REPOSITORY/dispatches` (токен с Contents: write). Оба запускают `ci-sync.yml` с `master`: sync, а при новой или ещё не опубликованной дате прайса `ci-build.yml` (deploy и ping omb.su). При прежней опубликованной дате публикации нет, поэтому цикла с omb.su не будет.
11. Сервер прайса не отвечает части runner'ов GitHub в Azure, а облако для runner'а выбрать нельзя. Поэтому job `price` запускает `yarn price` на пяти runner'ах, и `yarn sync` берёт таблицу с самой новой датой, а без таблиц загружает прайс сам. Сбой отдельного runner'а не должен красить прогон (`continue-on-error`). В артефакты класть только разобранные краны, не HTML: репозиторий публичный. Подробнее: [`docs/ci-cd.md`](./docs/ci-cd.md#загрузка-прайса).

Для записи в `master` боту нужно право push (branch protection).

Ветки: прод-деплой с `master`. Есть также `develop`. Ветки `static` и `redirect` хранят свои копии `ci-static.yml` и `ci-redirect.yml`; на `master` этих workflow нет.

## UI / ассеты

- Шрифты self-hosted: `static/fonts/` + `src/styles/fonts.css` (Playfair Display, Source Sans 3, кириллица + latin). Не возвращать blocking Google Fonts.
- В `fonts.css` нет `latin-ext` `@font-face` — иначе редкие диакритики (например Š) тянут ~30 KiB в critical path; glyph уходит в system fallback.
- `font-display: optional` + preload критичных woff2 в `Layout.astro` — меньше CLS и короче critical path (HTML→CSS→fonts). В preload входят `playfair-display-400-latin`, `source-sans-3-700-cyrillic` и `source-sans-3-700-latin`: их использует первый экран.
- `build.inlineStylesheets: 'always'` — мелкий CSS инлайнится, без render-blocking `/_astro/*.css`.
- Бейджи: тёмный текст на `--color-okay` / `--color-accent` / primary (WCAG AA); не возвращать cream-on-green/terracotta.
- Логотип: WebP `srcset` 384w / 665w / 768w + PNG fallback в `Header.astro`. Не возвращать один только `1x`/`2x`: на мобильном PageSpeed логотип рисуется около 665px и качал лишний `logo@2x.webp`.
- Favicon links в Layout: ico, 32px, apple-touch 180, manifest — не раздувать.
- Metrika: `webvisor: false`; загрузка после idle/`load`, чтобы не конкурировать с LCP. TTL кеша Metrika задаёт Яндекс — из репо не меняется.
- Карта на главной: iframe Яндекса без `src`, пока посетитель не нажмёт «Показать карту». Не возвращать автозагрузку `map-widget` — она ставит сторонние cookie и тянет неиспользуемый CSS и JS виджета.
- Кеш: GitHub Pages жёстко отдаёт `Cache-Control: max-age=600` на всё; `_headers` не поддерживается. Долгий кеш `/fonts/*` и `/assets/*` — только CDN поверх (Cloudflare Cache Rules). Без оранжевого облака insight «efficient cache lifetimes» для своих файлов останется.

При фронтенд-дизайне с нуля — соблюдать user rules по композиции; на этом сайте сохранять текущий vintage/industrial язык (`global.css`).

## Тесты

- Playwright: `test/e2e/main.test.ts` — проверка внешней price page (нужны env).
- `yarn test:ci` / `node --test test/ci/*.test.mjs` — контракты workflow без секретов. На PR и push в `master` их запускает `ci-checks.yml`.
- `yarn run check` перед PR при изменениях TS/Astro.
- Не коммитить `dist/`, `node_modules/`, `.astro/`.

## Правила для агентов

1. Не возвращать сетевой fetch прайса/Untappd в `yarn build` или в frontmatter страниц.
2. Не затирать `taps.json` пустым ответом прайса.
3. Не коммитить секреты; не печатать значения секретов в логи/PR.
4. Цену `/ 2` не «чинить» как баг.
5. Цены: сначала `omb_price_book`, иначе Excel через `price-match.ts` (нормализованная строка). Micromatch оставить для Untappd search. Если имя на Untappd отличается на 1–2 буквы и кандидат один, `search.ts` всё равно привязывает пиво. Ё и е считаются одной буквой. Если в имени крана есть год, а Untappd добавляет к тому же началу хвост вроде `IPA №8/2027`, пиво тоже привязывается. Коллаборация `Saliwa & Oh, My Beer!` совпадает с пивоварней Untappd `SALIWA`. <!-- pragma: allowlist secret -->
6. CI менять осторожно: sync и deploy — разные reusable workflows; retry — отдельный `workflow_run`.
7. Предпочитать маленькие PR; ветки `cursor/<name>-…` если так заведено у агента.
8. После правок sync/CI: прогнать `yarn run check`, при возможности `env -u PRIVATE_PRICE_URL yarn build` (должен собраться из JSON).
9. Dev-сервер по возможности оставлять на порту 3333, если уже запущен для проверки.
10. Документацию агентов (`AGENTS.md`, `CLAUDE.md`, Copilot, `.cursor/rules`, `static/llms.txt`) и `docs/` обновлять, если меняется sync/CI/контракт данных или публичная карта сайта.

## Карта ключевых файлов

```text
scripts/sync-taps.ts          оркестрация sync
scripts/fetch-price.ts        загрузка прайса в файл (CI)
src/lib/price.ts              HTML прайса
src/lib/price-table.ts        таблица прайса в файле
src/lib/price-book.ts         Supabase omb_price_book
src/lib/price-match.ts        матчинг цен (БД + Excel fallback)
src/lib/search.ts             Untappd / hash cache
src/lib/untappd-match.ts      ё=е, год в имени, коллаборация
src/lib/taps.ts               Map beer_slug → tap
src/lib/runtime-env.ts        env для Astro + Node
src/pages/taps/index.astro    UI кранов (только collection)
src/pages/tv/index.astro      экран для телевизора (только collection)
src/pages/taps/feed.xml.ts    YML
src/content.config.ts         Zod + loaders
.github/workflows/*           Pages pipeline
docs/                         человекочитаемые гайды
AGENTS.md / CLAUDE.md         инструкции агентам
.github/copilot-instructions.md
.cursor/rules/*.mdc           Cursor rules
static/llms.txt               публичный /llms.txt
```

## Cursor Cloud (если применимо)

- Node/Yarn должны удовлетворять `engines` и `.npmrc`.
- Секреты прайса/Untappd — через secrets окружения агента, не в репо.
- Для UI-проверок использовать браузер/computer use; для терминала — shell.
- Старт: `yarn dev` (порт 3333).
