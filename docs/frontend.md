# Frontend: UI, шрифты, a11y, перф

## Визуальный язык

Vintage / industrial. Токены в `src/styles/global.css`.  
Не переделывать дизайн оптом без явной просьбы. При дизайне с нуля — соблюдать user rules по композиции; на этом сайте сохранять текущий язык.

## Шрифты

- Self-hosted woff2: `static/fonts/` + `src/styles/fonts.css` (Playfair Display, Source Sans 3, кириллица + latin).
- **Не** возвращать blocking Google Fonts.
- **Нет** `latin-ext` `@font-face` — иначе редкие диакритики тянут ~30 KiB в critical path.
- `font-display: optional` + preload критичных лиц в `Layout.astro` — меньше CLS.

## CSS / build

- `build.inlineStylesheets: 'always'` — мелкий CSS инлайнится, без render-blocking `/_astro/*.css`.
- `experimental.incrementalBuild: true`.

## A11y

- Бейджи: тёмный текст на `--color-okay` / `--color-accent` / primary (WCAG AA). Не возвращать cream-on-green / terracotta на светлом тексте.
- Порядок заголовков без пропусков уровней (h2 → h3, не h4).

## Ассеты

- Логотип: WebP (`logo.webp`, `logo@2x.webp`) + PNG fallback в `Header.astro`.
- Favicon в Layout: ico, 32px, apple-touch 180, manifest — не раздувать.
- Статика: каталог **`static/`** (= Astro `publicDir`), не `public/`.

## Аналитика

- Metrika: `webvisor: false`; загрузка после idle/`load`, чтобы не конкурировать с LCP.
- **Не удалять** Metrika из-за insight «unused JavaScript» без явной просьбы.
- TTL кеша скрипта Metrika задаёт Яндекс — из репо не меняется.

## Кеш Pages

GitHub Pages отдаёт `Cache-Control: max-age=600` на всё; `_headers` не поддерживается.  
Долгий кеш `/fonts/*` и `/assets/*` — только CDN поверх (Cloudflare Cache Rules). Без CDN insight «efficient cache lifetimes» для своих файлов останется.
