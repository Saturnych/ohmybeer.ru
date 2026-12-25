# Sync кранов

## Зачем

Обновляет актуальный список разливных кранов и связанные данные Untappd **отдельным** процессом от сборки сайта.

```bash
yarn sync   # tsx scripts/sync-taps.ts
```

## Пайплайн

```text
1. HTML прайса (PRIVATE_PRICE_URL) → cheerio / price.ts
2. Обогащение Untappd / локальный beers_hash (search.ts)
3. Запись search.json
4. Цены: сначала `omb_price_book` для slug этого бара, если строки нет — Excel (`price-match.ts`, `normalizeLabel` Map — не micromatch)
5. Запись taps.json (+ updatedAt, Москва ISO +03:00)
```

## Коды выхода

| Ситуация                | Код | Файлы                                               |
| ----------------------- | --- | --------------------------------------------------- |
| Нет `PRIVATE_PRICE_URL` | 0   | не трогает                                          |
| URL есть, кранов 0      | 1   | не трогает (**никогда** не писать пустой taps.json) |
| В прайсе нет даты       | 1   | не трогает                                          |
| Успех                   | 0   | пишет JSON                                          |

## Цена на сайте

Отображаемая цена и цена в фиде: `Math.round(price / 2)` (полпорции).  
Реализация: `src/lib/screen.ts`. **Не менять** без явной просьбы владельца.

## Дата обновления

- `updatedAt` — дата со страницы прайса, а не время запуска sync. Формат: Moscow ISO (`+03:00`).
- UI: `formatTapUpdatedAt` (`src/lib/utils.ts`) — стиль gainup, без запятой.

## Матчинг

| Задача                  | Модуль                         | Метод                             |
| ----------------------- | ------------------------------ | --------------------------------- |
| БД → цена               | `price-book.ts`                | `omb_price_book`, slug этого бара |
| Excel → цена (fallback) | `price-match.ts`               | нормализованная строка / Map      |
| Untappd search          | `search.ts`                    | micromatch; если точного имени нет — одно близкое имя той же пивоварни (до 2 правок) |
| Кран по slug            | `taps.ts` → `tapsByBeerSlug()` | мемоизированная Map               |

## Env при запуске

См. [environment.md](./environment.md). Локально: `.env.local` → `.env`; shell не перезаписывается. Печать статуса ключей без значений.

## CI

Без `PRIVATE_PRICE_URL` job в CI падает, хотя сам `yarn sync` в этом случае выходит с кодом 0.

Sync на `master` забирает текущую вершину ветки, даже если workflow перезапустили со старого SHA. Коммит списка кранов пушится в `master`; если ветка успела уйти вперёд, job делает rebase и пушит снова.

Push в `master` после sync вызывает `notify-omb` и `deploy`. `ci-sync.yml` без расписания GitHub: его запускает внешний таймер через `workflow_dispatch` или человек, и он только синхронизирует краны. Если `updatedAt` прайса новый или эта дата ещё не попала в опубликованный `/taps/feed.xml`, сразу после sync стартует `ci-build.yml`: публикация и ping omb.su. Расписания у `ci-build.yml` нет.  
Событие `sync-deploy` объявлено в `ci-sync.yml` как `repository_dispatch`. Его можно прислать запросом `POST /repos/.../dispatches` с токеном Contents: write. Таймер вызывает `POST /repos/.../actions/workflows/ci-sync.yml/dispatches` с токеном Actions: write. Notify **не** внутри `sync-taps.yml`. Как вызвать и что происходит при падении sync: [ci-cd.md](./ci-cd.md).
