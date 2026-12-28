# Локальная разработка

## Требования

- Node.js `>=24.22.1`
- Yarn 1 (classic). Не переключать на pnpm/npm без явной просьбы.
- Секреты для sync: скопировать `.env.example` → `.env.local` / `.env` (файлы в `.gitignore`)

`.npmrc`: `engine-strict=true`, `ignore-scripts=true`.

## Установка

```bash
yarn
yarn playwright   # браузеры для e2e
```

## Команды

| Команда           | Что делает                                                    |
| ----------------- | ------------------------------------------------------------- |
| `yarn dev`        | Dev-сервер `http://localhost:3333` (`--host`)                 |
| `yarn sync`       | Обновить `src/data/taps.json` / `search.json` (нужны секреты) |
| `yarn price <файл>` | Только загрузить прайс в JSON, нужен CI (`PRIVATE_PRICE_URL` из shell) |
| `yarn sync:dev`   | sync + dev                                                    |
| `yarn sync:build` | sync + production build                                       |
| `yarn build`      | Offline-рендер из committed JSON → `dist/`                    |
| `yarn preview`    | Превью собранного сайта на 3333                               |
| `yarn run check`  | `tsc --noEmit` (не путать с `yarn check` = integrity)         |
| `yarn test:ci`    | Проверки workflow, без секретов и браузера                    |
| `yarn test`       | Playwright                                                    |
| `yarn format`     | Prettier                                                      |

## Sync локально

```bash
yarn sync
```

- Читает `.env.local`, затем `.env` (уже заданные в shell **не** перезаписываются).
- Печатает `set` / `empty` по ключам, **не значения**.
- Без `PRIVATE_PRICE_URL` — exit 0, файлы не трогает.
- Цены: `PRIVATE_SUPABASE_SECRET_KEY` → `omb_price_book`; без ключа или без строки — Excel.
- С URL, но 0 кранов — exit 1, файлы не трогает.

Подробнее: [sync.md](./sync.md), [environment.md](./environment.md).

## Проверка без сети

```bash
env -u PRIVATE_PRICE_URL yarn build
```

Должен собраться из уже закоммиченных JSON.

## Не коммитить

`dist/`, `node_modules/`, `.astro/`, `.env`, `.env.local`, токены, private price URL.
