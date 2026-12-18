---
locale: zh
pubDatetime: 2026-12-18T00:00:00Z
title: 你好，世界
description: blog.sylvan.me 的排版与渲染样本：涵盖标题层级、响应式图片、提示块、代码块、Merloom 图表、KaTeX 公式与脚注。
math: true
license: cc-by-nc-sa-4.0
aiLabel: made-with-ai
tags:
  - test
series: astro-blog-rendering
---

这是一篇用来检验 `blog.sylvan.me` 当前排版与渲染管线的样本文章。站点基于 [Astro 7](https://astro.build/)、Sätteri Markdown、原生 CSS 级联层（`@layer`）和 9 套可切换的明暗配色构建，默认使用 `everforest`。

文章同步提供中文、English、日本語与 Русский 四个版本；无论在哪个语言下阅读，底部的 Giscus 评论区都会通过固定 `term` 共享同一条讨论串，明暗切换时主题样式自动联动。

---

## 排版与基础元素

正文字宽锁定为 `43.75rem`（`16px` 基准下 `700px`），右侧保留 `14rem` 浮动目录栏。行内支持**粗体**、*斜体*、***粗斜体***、~~删除线~~、`行内代码`，以及上标 $x^2$（HTML 写法 X<sup>2</sup>）与下标 H<sub>2</sub>O。

- **无序列表**：适合并列要点
  - 支持嵌套层级缩进
    - 深层条目保持清晰节奏
- **有序列表**：用于步骤说明

1. 在 `dev` 分支完成写作与本地校验（`pnpm run ci`）。
2. 通过 `pnpm img` 预切图片为 AVIF / WebP 并同步至 `img.sylvan.me`。
3. 使用 `--no-ff` 合并进 `main`，触发 GitHub Actions 自动部署。

### 任务列表与表格

- [x] Astro 7 静态多页与四语路由
- [x] 离线响应式图片管线与 PhotoSwipe 灯箱
- [x] Merloom 构建期 SVG 图表与语义配色
- [ ] 记录下一篇技术笔记

| 语言 | 代码 | 正文字体 | 优先级 |
| :--- | :---: | :--- | ---: |
| 中文 | `zh` | Noto Sans SC | 1 |
| English | `en` | Noto Sans | 2 |
| 日本語 | `ja` | Noto Sans JP | 3 |
| Русский | `ru` | Noto Sans（西里尔子集） | 4 |

### 响应式图片与灯箱

文内只需写标准 Markdown 图片链接，构建期会自动展开为带 `avif` / `webp` 变体的 `<picture>` 元素，并在点击时按需加载 PhotoSwipe 灯箱：

![明日方舟：终末地](https://img.sylvan.me/2026/05/endfield-b7d47cbc/w1400.webp)

### 用于验证侧边目录在窄栏宽度下自动省略并弹出完整提示的超长三级标题

当二级或三级标题超过目录栏可用宽度时，侧边目录应自动以省略号截断，并在悬停时显示完整标题。

#### 四级标题不进入侧边目录

`h4` 及更深层级仅参与正文层次排版，不会把目录栏拉得过长。

---

## 引用与提示块

> 好的排版不应该抢走内容的注意力，它只在你切换明暗主题、缩放字号或打印页面时默默保持秩序。
>
> > 嵌套引用以一层为宜，避免视觉层级过深。

支持 5 种 GitHub 风格提示块，全部绑定到语义色 token：

> [!NOTE]
> 所有外部第三方脚本均使用 `async`，避免阻塞页面的模块脚本队列。

> [!TIP]
> 仅包含 `README.md`、`giscus.json` 等元文件的提交会自动跳过 CI 构建与部署。

> [!IMPORTANT]
> 四语译文应复用同一条 `img.sylvan.me` 图片 URL，只翻译 `alt` 描述文本。

> [!WARNING]
> 本地预览由于 `origin` 非生产域名，Giscus 内部会自动回退至内置明暗主题。

> [!CAUTION]
> 请勿将原始二进制图片或 `.env.local` 直接提交到 Git 仓库。

---

## 代码块

代码块由 Shiki 在构建期高亮，支持行号、文件名（`file`）、隐藏行号（`nolines`）、差异与高亮标注、悬挂缩进自动换行（`wrap`）以及长代码折叠（`collapse`）。

### 差异、高亮与词高亮

```ts file="config.ts"
// [!code word:everforest]
export const SITE = {
  website: "https://blog.sylvan.me/",
  themeScheme: "everforest", // [!code highlight]
  timezone: "Asia/Bangkok", // [!code --]
  timezone: "Asia/Shanghai", // [!code ++]
} as const;
```

### 精简命令（`nolines`）

```bash nolines
pnpm run dev
pnpm img
pnpm run ci
```

### 自动换行（`wrap`）

```ts wrap file="query.ts"
export const buildEndpoint = (base: string, params: Record<string, string>) => `${base}?${new URLSearchParams({ strict: "true", category: "Comments", ...params }).toString()}`;
```

### 长代码折叠与横向滚动（`collapse`）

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

## 图表（Merloom）

`mermaid` 栅栏通过 [Merloom](https://github.com/Sylvan-Cheng/merloom) 在构建期直接渲染为无内联 `<style>` 的纯净 SVG，配色经 `--diagram-*` CSS 变量自动适配 9 套主题的明暗模式。

### 发布流程（语义配色）

```mermaid
graph LR
    Dev[dev 分支开发] --> CI[本地 pnpm run ci]
    CI --> Merge[合并至 main]
    Merge --> Verify{Actions verify}
    Verify -->|通过| Deploy[rsync 部署 VPS]
    Verify -->|失败| Fix[回退修复]
    Fix --> Dev

    classDef ok fill:var(--diagram-success),color:var(--diagram-bg)
    classDef info fill:var(--diagram-info),color:var(--diagram-bg)
    classDef warn fill:var(--diagram-warning),color:var(--diagram-bg)
    class Deploy ok
    class Dev,CI,Merge,Verify info
    class Fix warn
```

### 时序图

```mermaid
sequenceDiagram
    participant Browser as 浏览器
    participant Caddy as Caddy VPS
    participant Giscus as giscus.app
    participant GitHub as GitHub API
    Browser->>Caddy: 请求文章 HTML 与静态资源
    Caddy-->>Browser: 返回静态页面与缓存字体
    Browser->>Giscus: preconnect 与空闲挂载 widget
    Giscus->>GitHub: 查询对应 Discussion
    GitHub-->>Giscus: 返回评论数据
    Giscus-->>Browser: 渲染评论区 iframe
```

### 状态图

```mermaid
stateDiagram-v2
    [*] --> Loading
    Loading --> Ready: iframe 加载完成
    Loading --> Error: 脚本或网络异常
    Error --> [*]
    Ready --> [*]
```

---

## 数学公式（KaTeX）

仅在正文包含公式或显式声明 `math: true` 的文章中加载 KaTeX 样式与核心 `.woff2` 字体。行内示例：质能方程 $E = mc^2$ 与欧拉恒等式 $e^{i\pi} + 1 = 0$。

高斯积分：

$$
\int_{0}^{\infty} e^{-x^2}\,dx = \frac{\sqrt{\pi}}{2}
$$

多行对齐（麦克斯韦方程组微分形式）：

$$
\begin{aligned}
\nabla \times \mathbf{B} - \frac{1}{c}\frac{\partial \mathbf{E}}{\partial t} &= \frac{4\pi}{c}\mathbf{J} \\
\nabla \cdot \mathbf{E} &= 4\pi\rho \\
\nabla \times \mathbf{E} + \frac{1}{c}\frac{\partial \mathbf{B}}{\partial t} &= \mathbf{0} \\
\nabla \cdot \mathbf{B} &= 0
\end{aligned}
$$

---

## 脚注与折叠面板

文章支持 GFM 脚注[^1]，悬停或点击编号时会弹出就地预览卡片，也可跳转至文末完整列表。[^2]

<details>
<summary>查看本页启用的按需增强脚本</summary>

- `heading-copy.ts`：标题锚点链接复制与无障碍提示。
- `code-block.ts`：代码块复制、自动换行切换与折叠展开。
- `footnotes.ts`：脚注就地悬浮预览。
- `lightbox.ts`：PhotoSwipe 灯箱（仅在文章含图片时挂载）。
- `giscus.ts`：提前握手、空闲挂载与加载/失败状态占位。

</details>

[^1]: 脚注编号与返回链接的 `aria-label` 会随当前页面语言自动本地化。
[^2]: 本页属于较长的排版样本，同时用于验证页脚 `PostEndMeta`、上下篇导航与 Giscus 评论区的垂直间距。
