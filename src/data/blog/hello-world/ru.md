---
locale: ru
pubDatetime: 2026-12-18T00:00:00Z
title: Привет, мир
description: "Образец вёрстки и рендеринга для blog.sylvan.me: заголовки, адаптивные изображения, заметки, блоки кода, диаграммы Merloom, формулы KaTeX и сноски."
math: true
license: cc-by-nc-sa-4.0
aiLabel: made-with-ai
tags:
  - test
series: astro-blog-rendering
---

Эта запись служит актуальным образцом типографики и конвейера рендеринга `blog.sylvan.me`. Сайт построен на [Astro 7](https://astro.build/), Sätteri Markdown, нативных каскадных слоях CSS (`@layer`) и 9 переключаемых светлых и тёмных темах (по умолчанию `everforest`).

Все четыре языковые версии — китайская, английская, японская и русская — разделяют общую ветку комментариев Giscus по фиксированному ключу `term`, а оформление виджета синхронизируется при переключении темы.

---

## Типографика и базовые элементы

Ширина колонки чтения задана как `43.75rem` (`700px` при базовом размере `16px`), справа на широких экранах расположена фиксированная панель оглавления шириной `14rem`. В строке доступны **полужирный**, *курсив*, ***полужирный курсив***, ~~зачёркивание~~, `встроенный код`, верхний индекс X<sup>2</sup> (или $x^2$) и нижний индекс H<sub>2</sub>O.

- **Маркированный список** аккуратно группирует пункты
  - Вложенные элементы сохраняют ровный отступ
    - Глубокие уровни остаются читаемыми
- **Нумерованный список** описывает последовательность шагов

1. Напишите текст в ветке `dev` и выполните локальную проверку `pnpm run ci`.
2. Подготовьте и загрузите варианты AVIF/WebP через `pnpm img`.
3. Выполните слияние в `main` с флагом `--no-ff`, чтобы запустить деплой в GitHub Actions.

### Список задач и таблица

- [x] Статический MPA на Astro 7 с маршрутизацией на 4 языках
- [x] Офлайн-конвейер адаптивных изображений и лайтбокс PhotoSwipe
- [x] Сборка SVG-диаграмм Merloom с семантическими токенами
- [ ] Опубликовать следующую техническую заметку

| Язык | Код | Основной шрифт | Приоритет |
| :--- | :---: | :--- | ---: |
| 中文 | `zh` | Noto Sans SC | 1 |
| English | `en` | Noto Sans | 2 |
| 日本語 | `ja` | Noto Sans JP | 3 |
| Русский | `ru` | Noto Sans (кириллица) | 4 |

### Адаптивные изображения и лайтбокс

В тексте указывается обычная ссылка Markdown; при сборке она автоматически разворачивается в `<picture>` с вариантами AVIF и WebP, а PhotoSwipe подгружается по клику:

![Arknights: Endfield](https://img.sylvan.me/2026/05/endfield-b7d47cbc/w1400.webp)

### Намеренно длинный заголовок раздела для проверки обрезки и всплывающей подсказки в боковом оглавлении

Если заголовок `h2` или `h3` не помещается в колонку оглавления шириной `14rem`, он обрезается многоточием, а при наведении показывается полностью.

#### Заголовки четвёртого уровня не попадают в оглавление

`h4` и более глубокие уровни структурируют текст, не перегружая боковую панель.

---

## Цитаты и выделенные блоки

> Хорошая типографика не отвлекает от текста — она незаметно держит ритм при смене темы, масштабировании шрифта и печати страницы.
>
> > Вложенные цитаты лучше ограничивать одним уровнем ради читаемости.

Все пять блоков в стиле GitHub привязаны к семантическим цветовым токенам:

> [!NOTE]
> Внешние скрипты всегда подключаются с атрибутом `async`, чтобы не блокировать модульные скрипты страницы.

> [!TIP]
> Коммиты, затрагивающие только метафайлы вроде `README.md` или `giscus.json`, автоматически пропускают сборку и деплой в CI.

> [!IMPORTANT]
> Во всех четырёх переводах используйте один и тот же URL `img.sylvan.me`, переводя только текст атрибута `alt`.

> [!WARNING]
> При локальном предпросмотре `origin` отличается от рабочего домена, поэтому Giscus автоматически переключается на встроенную тему.

> [!CAUTION]
> Не добавляйте исходные бинарные изображения и файл `.env.local` в репозиторий Git.

---

## Блоки кода

Подсветка синтаксиса выполняется Shiki на этапе сборки: поддерживаются номера строк, имя файла (`file`), скрытие номеров (`nolines`), пометки diff и выделения, мягкий перенос с висячим отступом (`wrap`) и сворачивание (`collapse`).

### Diff, выделение строк и слов

```ts file="config.ts"
// [!code word:everforest]
export const SITE = {
  website: "https://blog.sylvan.me/",
  themeScheme: "everforest", // [!code highlight]
  timezone: "Asia/Bangkok", // [!code --]
  timezone: "Asia/Shanghai", // [!code ++]
} as const;
```

### Короткие команды (`nolines`)

```bash nolines
pnpm run dev
pnpm img
pnpm run ci
```

### Мягкий перенос строк (`wrap`)

```ts wrap file="query.ts"
export const buildEndpoint = (base: string, params: Record<string, string>) => `${base}?${new URLSearchParams({ strict: "true", category: "Comments", ...params }).toString()}`;
```

### Сворачивание и горизонтальная прокрутка (`collapse`)

```ts collapse file="release-summary.ts"
export interface ReleaseCommit {
  hash: string;
  scope: string;
  subject: string;
  author: string;
}

export function formatReleaseSummary(
  project: string,
  commits: readonly ReleaseCommit[],
  includeFooter = true,
): string {
  const lines = [`# ${project} Release Notes`, ""];

  for (const commit of commits) {
    lines.push(
      `- [${commit.scope}] ${commit.subject} (${commit.hash.slice(0, 7)}) — authored by ${commit.author} — verified with biome, stylelint, tsc, node:test, and astro build`,
    );
  }

  if (includeFooter) {
    lines.push("", `Total commits: ${commits.length}`);
  }

  return lines.join("\n");
}
```

---

## Диаграммы (Merloom)

Блоки `mermaid` компилируются при сборке библиотекой [Merloom](https://github.com/Sylvan-Cheng/merloom) в чистый SVG без встроенного `<style>`. Цвета задаются через переменные `--diagram-*` и адаптируются ко всем 9 темам.

### Процесс публикации (семантическая палитра)

```mermaid
graph LR
    Dev[Разработка в dev] --> CI[pnpm run ci]
    CI --> Merge[Слияние в main]
    Merge --> Verify{Actions verify}
    Verify -->|Успех| Deploy[rsync на VPS]
    Verify -->|Ошибка| Fix[Исправление]
    Fix --> Dev

    classDef ok fill:var(--diagram-success),color:var(--diagram-bg)
    classDef info fill:var(--diagram-info),color:var(--diagram-bg)
    classDef warn fill:var(--diagram-warning),color:var(--diagram-bg)
    class Deploy ok
    class Dev,CI,Merge,Verify info
    class Fix warn
```

### Диаграмма последовательности

```mermaid
sequenceDiagram
    participant Browser as Браузер
    participant Caddy as Caddy VPS
    participant Giscus as giscus.app
    participant GitHub as GitHub API
    Browser->>Caddy: Запрос HTML и статических файлов
    Caddy-->>Browser: Страница и кешированные шрифты
    Browser->>Giscus: preconnect и фоновая загрузка виджета
    Giscus->>GitHub: Поиск связанного Discussion
    GitHub-->>Giscus: Данные комментариев
    Giscus-->>Browser: Отрисовка iframe
```

### Диаграмма состояний

```mermaid
stateDiagram-v2
    [*] --> Loading
    Loading --> Ready: iframe загружен
    Loading --> Error: ошибка скрипта или сети
    Error --> [*]
    Ready --> [*]
```

---

## Формулы (KaTeX)

Стили KaTeX и основные шрифты `.woff2` подключаются только на страницах с формулами или флагом `math: true`. В строке: $E = mc^2$ и тождество Эйлера $e^{i\pi} + 1 = 0$.

Интеграл Гаусса:

$$
\int_{0}^{\infty} e^{-x^2}\,dx = \frac{\sqrt{\pi}}{2}
$$

Выравнивание нескольких строк (уравнения Максвелла в дифференциальной форме):

$$
\begin{aligned}
\nabla \times \mathbf{B} - \frac{1}{c}\frac{\partial \mathbf{E}}{\partial t} &= \frac{4\pi}{c}\mathbf{J} \\
\nabla \cdot \mathbf{E} &= 4\pi\rho \\
\nabla \times \mathbf{E} + \frac{1}{c}\frac{\partial \mathbf{B}}{\partial t} &= \mathbf{0} \\
\nabla \cdot \mathbf{B} &= 0
\end{aligned}
$$

---

## Сноски и раскрывающийся блок

Поддерживаются сноски GFM[^1] со всплывающей карточкой при наведении или клике и переходом к списку внизу статьи.[^2]

<details>
<summary>Показать активные клиентские скрипты на странице</summary>

- `heading-copy.ts` — копирование якорных ссылок заголовков с уведомлением для скринридеров.
- `code-block.ts` — копирование, переключение переноса строк и сворачивание.
- `footnotes.ts` — всплывающий предпросмотр сносок.
- `lightbox.ts` — лайтбокс PhotoSwipe (подключается только при наличии изображений).
- `giscus.ts` — предварительное соединение, фоновая загрузка и состояния загрузки/ошибки.

</details>

[^1]: Номера сносок и подписи `aria-label` для обратных ссылок локализуются автоматически.
[^2]: Длина этого образца также позволяет проверить вертикальный ритм между `PostEndMeta`, навигацией по записям и комментариями Giscus.
