# Contributing

## Ветки и PR

- Прод: `master`
- Агентские ветки (если так заведено): `cursor/<name>-3853`
- Предпочитать **маленькие** PR с одним смыслом
- После merge агент-доков / sync / CI — обновлять соответствующие MD

## Инварианты (не ломать)

1. Не возвращать сетевой fetch прайса/Untappd в `yarn build` или frontmatter страниц.
2. Не затирать `taps.json` пустым ответом прайса.
3. Не коммитить секреты; не печатать значения секретов.
4. Цену `/ 2` не «чинить» как баг.
5. Цены: сначала `omb_price_book`, иначе Excel через `price-match.ts`; micromatch — для Untappd search.
6. CI: sync и deploy — разные reusable workflows; notify — отдельный job; retry — `workflow_run`.
7. Public assets — каталог `static/`, не `public/`.
8. Yarn 1 + Node `>=24.22.1`.

## Перед PR

```bash
yarn test:ci
yarn run check
env -u PRIVATE_PRICE_URL yarn build   # по возможности
```

## Документация

| Что меняется          | Что обновить                                                   |
| --------------------- | -------------------------------------------------------------- |
| Sync / данные         | `docs/sync.md`, `docs/data-model.md`, `AGENTS.md`              |
| CI                    | `docs/ci-cd.md`, `AGENTS.md`, `.cursor/rules/ci-workflows.mdc`, `supabase/ohmybeer-sync-cron.sql` | <!-- pragma: allowlist secret -->
| UI/шрифты/a11y        | `docs/frontend.md`, `.cursor/rules/astro-ui.mdc`               |
| Публичная карта сайта | `static/llms.txt`, `docs/feeds.md`                             |
| Env                   | `docs/environment.md`, `.env.example`                          |

Полный чеклист для агентов: [`AGENTS.md`](../AGENTS.md).
