import type { Dict, TemplateDict } from "./config.ts";

function ruPlural(
  count: number,
  one: string,
  few: string,
  many: string,
): string {
  const abs = Math.abs(count);
  const mod10 = abs % 10;
  const mod100 = abs % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} ${one}`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} ${few}`;
  }
  return `${count} ${many}`;
}

const POST_COUNT = {
  zh: (count) => `${count} 篇文章`,
  en: (count) => `${count} ${count === 1 ? "post" : "posts"}`,
  ja: (count) => `${count} 記事`,
  ru: (count) => ruPlural(count, "запись", "записи", "записей"),
} satisfies TemplateDict<number>;

const RECENT_POSTS = {
  zh: "近期文章",
  en: "Recent Posts",
  ja: "最近の記事",
  ru: "Недавние записи",
} satisfies Dict;

const COPIED = {
  zh: "已复制",
  en: "Copied",
  ja: "コピー済み",
  ru: "Скопировано",
} satisfies Dict;

export const UI = {
  nav: {
    skipToContent: {
      zh: "跳至正文",
      en: "Skip to content",
      ja: "コンテンツへスキップ",
      ru: "Перейти к содержимому",
    } satisfies Dict,
    posts: {
      zh: "文章",
      en: "Posts",
      ja: "記事",
      ru: "Записи",
    } satisfies Dict,
    projects: {
      zh: "项目",
      en: "Projects",
      ja: "プロジェクト",
      ru: "Проекты",
    } satisfies Dict,
    about: {
      zh: "关于",
      en: "About",
      ja: "About",
      ru: "О сайте",
    } satisfies Dict,
    search: {
      zh: "搜索",
      en: "Search",
      ja: "検索",
      ru: "Поиск",
    } satisfies Dict,
    primary: {
      zh: "主导航",
      en: "Primary navigation",
      ja: "メインナビゲーション",
      ru: "Основная навигация",
    } satisfies Dict,
    openMenu: {
      zh: "打开菜单",
      en: "Open menu",
      ja: "メニューを開く",
      ru: "Открыть меню",
    } satisfies Dict,
    closeMenu: {
      zh: "关闭菜单",
      en: "Close menu",
      ja: "メニューを閉じる",
      ru: "Закрыть меню",
    } satisfies Dict,
    selectLanguage: {
      zh: "选择语言",
      en: "Select language",
      ja: "言語を選択",
      ru: "Выбрать язык",
    } satisfies Dict,
    themeToggle: {
      zh: "切换浅色/深色外观",
      en: "Toggle light/dark theme",
      ja: "ライト/ダークテーマを切り替え",
      ru: "Переключить светлую/тёмную тему",
    } satisfies Dict,
  },

  home: {
    heading: {
      zh: "你好，我是 Sylvan。",
      en: "Hi, I'm Sylvan.",
      ja: "こんにちは、Sylvan です。",
      ru: "Привет, я Sylvan.",
    } satisfies Dict,
    lead: {
      zh: "平时写写代码、做点小项目，把值得回看的笔记和想法记在这里。",
      en: "I build small projects, tinker with code, and keep notes worth revisiting.",
      ja: "ちょっとしたコードを書いたり小さなプロジェクトを作ったりしながら、また読み返したいメモをここに残しています。",
      ru: "Пишу небольшие проекты и полезный код, а заодно собираю здесь заметки, к которым хочется возвращаться.",
    } satisfies Dict,
    desc: {
      zh: "Sylvan 的个人博客，记录开发实践、小项目与值得回看的思考。",
      en: "Sylvan's personal blog — notes on software, small projects, and occasional thoughts worth revisiting.",
      ja: "Sylvan の個人ブログ。ソフトウェア、小さなプロジェクト、日々の思索の記録。",
      ru: "Личный блог Sylvan: разработка, небольшие проекты и заметки, к которым хочется возвращаться.",
    } satisfies Dict,
    featuredProjects: {
      zh: "精选项目",
      en: "Selected Projects",
      ja: "主なプロジェクト",
      ru: "Избранные проекты",
    } satisfies Dict,
    recentPosts: RECENT_POSTS,
    allProjects: {
      zh: (n) => `全部 ${n} 个项目`,
      en: (n) => (n === 1 ? "1 project" : `All ${n} projects`),
      ja: (n) => `全 ${n} プロジェクト`,
      ru: (n) => `Все проекты (${n})`,
    } satisfies TemplateDict<number>,
    allPosts: {
      zh: (n) => `全部 ${n} 篇文章`,
      en: (n) => (n === 1 ? "1 post" : `All ${n} posts`),
      ja: (n) => `全 ${n} 記事`,
      ru: (n) => `Все записи (${n})`,
    } satisfies TemplateDict<number>,
  },

  projects: {
    title: {
      zh: "项目",
      en: "Projects",
      ja: "プロジェクト",
      ru: "Проекты",
    } satisfies Dict,
    desc: {
      zh: "小工具、实验与个人项目。",
      en: "Small tools, experiments, and personal projects.",
      ja: "小さなツール、実験、個人プロジェクト。",
      ru: "Небольшие инструменты, эксперименты и личные проекты.",
    } satisfies Dict,
    empty: {
      zh: "暂无项目。",
      en: "No projects yet.",
      ja: "プロジェクトはまだありません。",
      ru: "Проектов пока нет.",
    } satisfies Dict,
    status: {
      active: {
        zh: "进行中",
        en: "Active",
        ja: "進行中",
        ru: "Активный",
      } satisfies Dict,
      experiment: {
        zh: "实验中",
        en: "Experiment",
        ja: "実験中",
        ru: "Эксперимент",
      } satisfies Dict,
      maintained: {
        zh: "维护中",
        en: "Maintained",
        ja: "メンテナンス中",
        ru: "Поддерживается",
      } satisfies Dict,
      archived: {
        zh: "已归档",
        en: "Archived",
        ja: "アーカイブ済み",
        ru: "В архиве",
      } satisfies Dict,
    },
    linkKind: {
      demo: {
        zh: "演示",
        en: "Demo",
        ja: "デモ",
        ru: "Демо",
      } satisfies Dict,
      github: {
        zh: "GitHub",
        en: "GitHub",
        ja: "GitHub",
        ru: "GitHub",
      } satisfies Dict,
      source: {
        zh: "源码",
        en: "Source",
        ja: "ソース",
        ru: "Код",
      } satisfies Dict,
      article: {
        zh: "文章",
        en: "Post",
        ja: "記事",
        ru: "Статья",
      } satisfies Dict,
    },
  },

  posts: {
    title: {
      zh: "文章",
      en: "Posts",
      ja: "記事",
      ru: "Записи",
    } satisfies Dict,
    desc: {
      zh: "技术笔记与随笔。",
      en: "Technical notes and occasional essays.",
      ja: "普段書いている技術メモと雑記。",
      ru: "Технические заметки и небольшие эссе.",
    } satisfies Dict,
    empty: {
      zh: "暂无文章。",
      en: "No posts yet.",
      ja: "記事はまだありません。",
      ru: "Записей пока нет.",
    } satisfies Dict,
  },

  archives: {
    title: {
      zh: "归档",
      en: "Archive",
      ja: "アーカイブ",
      ru: "Архив",
    } satisfies Dict,
    desc: {
      zh: "按年份整理的站内文章。",
      en: "Every post, grouped by year.",
      ja: "公開年別の記事アーカイブ。",
      ru: "Архив записей по годам.",
    } satisfies Dict,
    tabs: {
      all: {
        zh: "全部",
        en: "All",
        ja: "すべて",
        ru: "Все",
      } satisfies Dict,
      series: {
        zh: "系列",
        en: "Series",
        ja: "シリーズ",
        ru: "Серии",
      } satisfies Dict,
      tags: {
        zh: "标签",
        en: "Tags",
        ja: "タグ",
        ru: "Теги",
      } satisfies Dict,
      archive: {
        zh: "归档",
        en: "Archive",
        ja: "アーカイブ",
        ru: "Архив",
      } satisfies Dict,
    },
    postCount: POST_COUNT,
  },

  series: {
    title: {
      zh: "系列",
      en: "Series",
      ja: "シリーズ",
      ru: "Серии",
    } satisfies Dict,
    desc: {
      zh: "按阅读顺序整理的专题文章。",
      en: "Multi-part posts meant to be read in order.",
      ja: "読む順にまとめた記事シリーズ。",
      ru: "Подборки записей в порядке чтения.",
    } satisfies Dict,
    empty: {
      zh: "暂无系列。",
      en: "No series yet.",
      ja: "シリーズはまだありません。",
      ru: "Серий записей пока нет.",
    } satisfies Dict,
    postCount: POST_COUNT,
    updated: {
      zh: "更新于",
      en: "Updated",
      ja: "更新",
      ru: "Обновлено",
    } satisfies Dict,
  },

  tags: {
    title: {
      zh: "标签",
      en: "Tags",
      ja: "タグ",
      ru: "Теги",
    } satisfies Dict,
    desc: {
      zh: "按标签浏览站内文章。",
      en: "Browse posts by topic.",
      ja: "タグ別の記事一覧。",
      ru: "Записи по темам.",
    } satisfies Dict,
    label: {
      zh: "标签",
      en: "Tag",
      ja: "タグ",
      ru: "Тег",
    } satisfies Dict,
    descFiltered: {
      zh: (tag) => `「${tag}」相关文章。`,
      en: (tag) => `Posts tagged "${tag}".`,
      ja: (tag) => `「${tag}」タグの記事一覧。`,
      ru: (tag) => `Записи с тегом «${tag}».`,
    } satisfies TemplateDict<string>,
    empty: {
      zh: "暂无标签。",
      en: "No tags yet.",
      ja: "タグはまだありません。",
      ru: "Тегов пока нет.",
    } satisfies Dict,
  },

  post: {
    prev: {
      zh: "上一篇",
      en: "Previous Post",
      ja: "前の記事",
      ru: "Предыдущая",
    } satisfies Dict,
    next: {
      zh: "下一篇",
      en: "Next Post",
      ja: "次の記事",
      ru: "Следующая",
    } satisfies Dict,
    wordsCount: {
      zh: (count) => `${count} 字`,
      en: (count) => `${count} ${count === 1 ? "word" : "words"}`,
      ja: (count) => `${count} 文字`,
      ru: (count) => ruPlural(count, "слово", "слова", "слов"),
    } satisfies TemplateDict<number>,
    readTime: {
      zh: (minutes) => `约 ${minutes} 分钟`,
      en: (minutes) => `${minutes} min read`,
      ja: (minutes) => `約 ${minutes} 分`,
      ru: (minutes) =>
        `${ruPlural(minutes, "минута", "минуты", "минут")} чтения`,
    } satisfies TemplateDict<number>,
    backToTop: {
      zh: "顶部",
      en: "Top",
      ja: "先頭へ",
      ru: "Наверх",
    } satisfies Dict,
    toc: {
      zh: "目录",
      en: "Contents",
      ja: "目次",
      ru: "Содержание",
    } satisfies Dict,
    footnotes: {
      zh: "脚注",
      en: "Footnotes",
      ja: "脚注",
      ru: "Сноски",
    } satisfies Dict,
    share: {
      zh: "分享",
      en: "Share",
      ja: "共有",
      ru: "Поделиться",
    } satisfies Dict,
    copyLink: {
      zh: "复制链接",
      en: "Copy link",
      ja: "リンクをコピー",
      ru: "Скопировать ссылку",
    } satisfies Dict,
    copied: COPIED,
    copyError: {
      zh: "复制失败",
      en: "Copy failed",
      ja: "コピー失敗",
      ru: "Ошибка копирования",
    } satisfies Dict,
    sectionCopied: {
      zh: "已复制本节链接",
      en: "Section link copied",
      ja: "セクションリンクをコピーしました",
      ru: "Ссылка на раздел скопирована",
    } satisfies Dict,
    footnoteJump: {
      zh: "文末",
      en: "End",
      ja: "末尾",
      ru: "К сноске",
    } satisfies Dict,
    copySectionLink: {
      zh: (heading) => (heading ? `复制「${heading}」的链接` : "复制本节链接"),
      en: (heading) =>
        heading ? `Copy link to "${heading}"` : "Copy section link",
      ja: (heading) =>
        heading
          ? `「${heading}」へのリンクをコピー`
          : "セクションリンクをコピー",
      ru: (heading) =>
        heading
          ? `Скопировать ссылку на «${heading}»`
          : "Скопировать ссылку на раздел",
    } satisfies TemplateDict<string>,
    taskDone: {
      zh: "已完成任务",
      en: "Completed task",
      ja: "完了したタスク",
      ru: "Выполненная задача",
    } satisfies Dict,
    taskTodo: {
      zh: "未完成任务",
      en: "Incomplete task",
      ja: "未完了のタスク",
      ru: "Невыполненная задача",
    } satisfies Dict,
    backToRef: {
      zh: "返回正文",
      en: "Back to reference",
      ja: "本文の参照元へ戻る",
      ru: "Вернуться к тексту",
    } satisfies Dict,
    rssDiagram: {
      zh: "[图表，请在网页版查看]",
      en: "[Diagram — view on web]",
      ja: "[図表（Web ページで閲覧）]",
      ru: "[Диаграмма — открыть на сайте]",
    } satisfies Dict,
  },

  codeBlock: {
    wrap: {
      zh: "换行",
      en: "Wrap",
      ja: "折り返し",
      ru: "Перенос",
    } satisfies Dict,
    wrapped: {
      zh: "已换行",
      en: "Wrapped",
      ja: "折り返し中",
      ru: "Перенос вкл.",
    } satisfies Dict,
    copy: {
      zh: "复制",
      en: "Copy",
      ja: "コピー",
      ru: "Скопировать",
    } satisfies Dict,
    copied: COPIED,
    copyError: {
      zh: "复制失败",
      en: "Copy failed",
      ja: "コピー失敗",
      ru: "Ошибка",
    } satisfies Dict,
    enableWrap: {
      zh: "开启自动换行",
      en: "Enable word wrap",
      ja: "自動折り返しを有効化",
      ru: "Включить перенос строк",
    } satisfies Dict,
    disableWrap: {
      zh: "关闭自动换行",
      en: "Disable word wrap",
      ja: "自動折り返しを無効化",
      ru: "Отключить перенос строк",
    } satisfies Dict,
    expand: {
      zh: "展开全部",
      en: "Expand all",
      ja: "すべて展開",
      ru: "Развернуть",
    } satisfies Dict,
    collapse: {
      zh: "收起",
      en: "Collapse",
      ja: "折りたたむ",
      ru: "Свернуть",
    } satisfies Dict,
    linesTotal: {
      zh: "共 {total} 行",
      en: "{total} lines",
      ja: "全 {total} 行",
      ru: "Строк: {total}",
    } satisfies Dict,
  },

  search: {
    title: {
      zh: "搜索",
      en: "Search",
      ja: "検索",
      ru: "Поиск",
    } satisfies Dict,
    desc: {
      zh: "搜索站内全部文章。",
      en: "Search all posts.",
      ja: "サイト内の記事検索。",
      ru: "Поиск по всем записям сайта.",
    } satisfies Dict,
    recentPosts: RECENT_POSTS,
    keys: {
      select: {
        zh: "选择",
        en: "Select",
        ja: "選択",
        ru: "Выбрать",
      } satisfies Dict,
      open: {
        zh: "打开",
        en: "Open",
        ja: "開く",
        ru: "Открыть",
      } satisfies Dict,
      clear: {
        zh: "清空 / 返回",
        en: "Clear / Back",
        ja: "クリア / 戻る",
        ru: "Сброс / Назад",
      } satisfies Dict,
    },
    clear: {
      zh: "清空",
      en: "Clear",
      ja: "クリア",
      ru: "Очистить",
    } satisfies Dict,
    inputLabel: {
      zh: "搜索站内文章",
      en: "Search posts",
      ja: "記事を検索",
      ru: "Поиск по записям",
    } satisfies Dict,
    resultsLabel: {
      zh: "搜索结果",
      en: "Search results",
      ja: "検索結果",
      ru: "Результаты поиска",
    } satisfies Dict,
    resultCountOne: {
      zh: "找到 1 篇与「{term}」相关的文章",
      en: '1 post matching "{term}"',
      ja: "「{term}」の検索結果：1 件",
      ru: "Найдено по запросу «{term}»: 1",
    } satisfies Dict,
    resultCountMany: {
      zh: "找到 {count} 篇与「{term}」相关的文章",
      en: '{count} posts matching "{term}"',
      ja: "「{term}」の検索結果：{count} 件",
      ru: "Найдено по запросу «{term}»: {count}",
    } satisfies Dict,
    noResults: {
      zh: "没有找到与「{term}」相关的文章。",
      en: 'No posts found for "{term}".',
      ja: "「{term}」に一致する記事は見つかりませんでした。",
      ru: "По запросу «{term}» ничего не найдено.",
    } satisfies Dict,
    loadError: {
      zh: "搜索加载失败，请稍后重试。",
      en: "Search index failed to load. Please try again.",
      ja: "検索インデックスを読み込めませんでした。",
      ru: "Не удалось загрузить поисковый индекс.",
    } satisfies Dict,
    devTitle: {
      zh: "开发模式提示",
      en: "Development mode",
      ja: "開発モード",
      ru: "Режим разработки",
    } satisfies Dict,
    devDesc: {
      zh: "搜索索引会在生产构建时由 Pagefind 生成，请运行 pnpm build 后预览测试。",
      en: "The Pagefind search index is generated during production builds. Run pnpm build and preview to test search.",
      ja: "検索インデックスは本番ビルド時に Pagefind で生成されます。pnpm build の後にプレビューで確認してください。",
      ru: "Поисковый индекс Pagefind создаётся при продакшен-сборке. Запустите pnpm build и preview для проверки.",
    } satisfies Dict,
    noJs: {
      zh: "站内搜索需要启用 JavaScript，你可以先浏览下方近期文章或归档页。",
      en: "Site search requires JavaScript. You can still browse recent posts below or visit the archive.",
      ja: "サイト内検索には JavaScript が必要です。下の最近の記事やアーカイブから閲覧できます。",
      ru: "Для поиска по сайту требуется JavaScript. Вы можете просмотреть недавние записи ниже или открыть архив.",
    } satisfies Dict,
  },

  about: {
    title: {
      zh: "关于",
      en: "About",
      ja: "About",
      ru: "О сайте",
    } satisfies Dict,
    desc: {
      zh: "关于 Sylvan 与这个博客。",
      en: "About Sylvan and this blog.",
      ja: "Sylvan とこのブログについて。",
      ru: "О Sylvan и этом блоге.",
    } satisfies Dict,
  },

  license: {
    title: {
      zh: "License",
      en: "License",
      ja: "License",
      ru: "License",
    } satisfies Dict,
    desc: {
      zh: "本站文章与代码的版权说明。",
      en: "Licensing terms for posts and code here.",
      ja: "このサイトの記事とコードのライセンス。",
      ru: "Условия лицензирования текстов и кода на этом сайте.",
    } satisfies Dict,
  },

  pagination: {
    ariaLabel: {
      zh: "分页导航",
      en: "Pagination",
      ja: "ページネーション",
      ru: "Навигация по страницам",
    } satisfies Dict,
    prev: {
      zh: "上一页",
      en: "Prev",
      ja: "前へ",
      ru: "Назад",
    } satisfies Dict,
    next: {
      zh: "下一页",
      en: "Next",
      ja: "次へ",
      ru: "Вперёд",
    } satisfies Dict,
    pageOf: {
      zh: ({ current, total }) => `第 ${current} / ${total} 页`,
      en: ({ current, total }) => `Page ${current} of ${total}`,
      ja: ({ current, total }) => `${current} / ${total} ページ`,
      ru: ({ current, total }) => `Страница ${current} из ${total}`,
    } satisfies TemplateDict<{ current: number; total: number }>,
  },

  mobile: {
    language: {
      zh: "语言",
      en: "Language",
      ja: "言語",
      ru: "Язык",
    } satisfies Dict,
    appearance: {
      zh: "外观",
      en: "Appearance",
      ja: "外観",
      ru: "Тема",
    } satisfies Dict,
    light: {
      zh: "浅色",
      en: "Light",
      ja: "ライト",
      ru: "Светлая",
    } satisfies Dict,
    dark: {
      zh: "深色",
      en: "Dark",
      ja: "ダーク",
      ru: "Тёмная",
    } satisfies Dict,
  },

  lightbox: {
    close: {
      zh: "关闭",
      en: "Close",
      ja: "閉じる",
      ru: "Закрыть",
    } satisfies Dict,
    zoom: {
      zh: "缩放",
      en: "Zoom",
      ja: "拡大・縮小",
      ru: "Увеличить",
    } satisfies Dict,
    prev: {
      zh: "上一张",
      en: "Previous",
      ja: "前へ",
      ru: "Назад",
    } satisfies Dict,
    next: {
      zh: "下一张",
      en: "Next",
      ja: "次へ",
      ru: "Вперёд",
    } satisfies Dict,
    error: {
      zh: "图片加载失败。",
      en: "The image could not be loaded.",
      ja: "画像を読み込めませんでした。",
      ru: "Не удалось загрузить изображение.",
    } satisfies Dict,
  },

  comments: {
    loading: {
      zh: "评论加载中…",
      en: "Loading comments…",
      ja: "コメントを読み込み中…",
      ru: "Загрузка комментариев…",
    } satisfies Dict,
    error: {
      zh: "评论加载失败。",
      en: "Comments could not be loaded.",
      ja: "コメントを読み込めませんでした。",
      ru: "Не удалось загрузить комментарии.",
    } satisfies Dict,
  },

  notFound: {
    title: {
      zh: "页面不存在",
      en: "Page not found",
      ja: "ページが見つかりません",
      ru: "Страница не найдена",
    } satisfies Dict,
    desc: {
      zh: "页面可能已移除，或链接有误。",
      en: "This page may have moved or no longer exists.",
      ja: "お探しのページは移動したか、存在しない可能性があります。",
      ru: "Возможно, эта страница была перемещена или не существует.",
    } satisfies Dict,
    goHome: {
      zh: "返回首页",
      en: "Back home",
      ja: "ホームに戻る",
      ru: "На главную",
    } satisfies Dict,
  },
} as const;
