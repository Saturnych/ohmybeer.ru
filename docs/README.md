# Документация Oh, My Beer!

Крафтовый бар в Москве: статический сайт на Astro 7 → GitHub Pages.

| Документ                                       | О чём                           |
| ---------------------------------------------- | ------------------------------- |
| [architecture.md](./architecture.md)           | Стек, страницы, поток данных    |
| [local-development.md](./local-development.md) | Установка, команды, порты       |
| [environment.md](./environment.md)             | Переменные окружения и секреты  |
| [sync.md](./sync.md)                           | Обновление кранов (`yarn sync`) |
| [data-model.md](./data-model.md)               | JSON, content collections, цены |
| [ci-cd.md](./ci-cd.md)                         | GitHub Actions, внешний `sync-deploy` и деплой Pages |
| [frontend.md](./frontend.md)                   | UI, шрифты, a11y, перф          |
| [tv-display.md](./tv-display.md)               | Экран `/tv/` для телевизора     |
| [feeds.md](./feeds.md)                         | YML-фид и `/llms.txt`           |
| [testing.md](./testing.md)                     | Проверки и Playwright           |
| [contributing.md](./contributing.md)           | PR, ветки, инварианты           |
| [agents.md](./agents.md)                       | Документация для ИИ-агентов     |

Корневые указатели для агентов (не дублировать целиком сюда):

- [`AGENTS.md`](../AGENTS.md) — полный гайд для агентов
- [`CLAUDE.md`](../CLAUDE.md), [`.github/copilot-instructions.md`](../.github/copilot-instructions.md), [`.cursor/rules/`](../.cursor/rules/)
