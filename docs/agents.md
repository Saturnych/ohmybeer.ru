# Документация для ИИ-агентов

Человекочитаемые гайды лежат в этой папке [`docs/`](./README.md).

**Операционные инструкции для агентов** (инварианты, sync vs build, CI, env) — в корне репозитория:

| Файл | Для кого |
| ---- | -------- |
| [`AGENTS.md`](../AGENTS.md) | Все агенты — **источник истины** |
| [`CLAUDE.md`](../CLAUDE.md) | Claude Code / совместимые |
| [`.github/copilot-instructions.md`](../.github/copilot-instructions.md) | GitHub Copilot |
| [`.cursor/rules/*.mdc`](../.cursor/rules/) | Cursor |
| [`static/llms.txt`](../static/llms.txt) | Публичный `/llms.txt` для агентов, читающих сайт |

При изменении контрактов sync/CI/данных обновлять и `docs/`, и корневой `AGENTS.md` (краткие указатели CLAUDE/Copilot/Cursor — без второй полной копии).
