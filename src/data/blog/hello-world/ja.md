---
locale: ja
pubDatetime: 2026-12-18T00:00:00Z
title: こんにちは、世界
description: blog.sylvan.me の組版・レンダリング見本記事。見出し階層、レスポンシブ画像、アラート、コードブロック、Merloom 図、KaTeX 数式、脚注を確認できます。
math: true
license: cc-by-nc-sa-4.0
aiLabel: made-with-ai
tags:
  - test
series: astro-blog-rendering
---

この記事は `blog.sylvan.me` の組版とレンダリングパイプラインをまとめて確認するための見本です。[Astro 7](https://astro.build/)、Sätteri Markdown、ネイティブ CSS カスケードレイヤー（`@layer`）、そして切り替え可能な 9 種類のライト／ダークテーマ（既定は `everforest`）で構築しています。

日本語・中文・English・Русский の 4 言語版は固定の `term` で同じ Giscus ディスカッションを共有し、外観テーマを切り替えるとコメント欄も連動します。

---

## 組版と基本要素

本文カラム幅は `43.75rem`（`16px` 基準で `700px`）、デスクトップでは右側に `14rem` の追従目次を配置しています。インラインでは**太字**、*斜体*、***太字斜体***、~~打ち消し線~~、`インラインコード`、上付き X<sup>2</sup>（数式では $x^2$）、下付き H<sub>2</sub>O を使用できます。

- **箇条書きリスト**：並列する要点を整理
  - ネスト時も自然なインデントを維持
    - 深い階層でも視認性を確保
- **番号付きリスト**：手順の記述に使用

1. `dev` ブランチで執筆し、`pnpm run ci` でローカル検証する。
2. `pnpm img` で AVIF / WebP を事前生成し、`img.sylvan.me` にアップロードする。
3. `--no-ff` で `main` にマージし、GitHub Actions で自動デプロイする。

### タスクリストと表

- [x] Astro 7 静的 MPA と 4 言語ルーティング
- [x] オフライン画像パイプラインと PhotoSwipe ライトボックス
- [x] Merloom によるビルド時 SVG 図表とセマンティック配色
- [ ] 次の技術メモを公開する

| 言語 | コード | 本文フォント | 優先度 |
| :--- | :---: | :--- | ---: |
| 中文 | `zh` | Noto Sans SC | 1 |
| English | `en` | Noto Sans | 2 |
| 日本語 | `ja` | Noto Sans JP | 3 |
| Русский | `ru` | Noto Sans（キリル文字） | 4 |

### レスポンシブ画像とライトボックス

本文には標準の Markdown 画像 URL を書くだけで、ビルド時に AVIF / WebP を含む `<picture>` へ展開され、クリック時に PhotoSwipe ライトボックスが遅延ロードされます。

![アークナイツ：エンドフィールド](https://img.sylvan.me/2026/05/endfield-b7d47cbc/w1400.webp)

### 狭いサイドバー目次で省略記号とホバー時の全文ツールチップを確認するための非常に長い見出し

`h2` や `h3` が目次カラム幅を超えると、自動的に省略記号で切り詰められ、ホバーで全文が表示されます。

#### h4 以降の見出しは目次に含めません

`h4` 以下は本文内の構造整理にのみ使い、目次が煩雑になるのを防ぎます。

---

## 引用とアラート

> 良い組版は主張しすぎず、テーマ切り替えや文字サイズ変更、印刷時にも静かに秩序を保ちます。
>
> > ネスト引用は読みやすさのため 1 段までに抑えます。

5 種類の GitHub 風アラートはすべてセマンティックカラートークンに紐付いています。

> [!NOTE]
> 外部のサードパーティスクリプトは常に `async` で読み込み、モジュールスクリプトをブロックしません。

> [!TIP]
> `README.md` や `giscus.json` などのメタファイルのみを変更したコミットでは、CI ビルドとデプロイを自動スキップします。

> [!IMPORTANT]
> 4 言語の翻訳では同一の `img.sylvan.me` 画像 URL を共有し、`alt` テキストのみを翻訳してください。

> [!WARNING]
> ローカルプレビューは本番オリジンと異なるため、Giscus 内部は自動的に組み込みテーマへフォールバックします。

> [!CAUTION]
> 生のバイナリ画像や `.env.local` を Git リポジトリにコミットしないでください。

---

## コードブロック

Shiki によるビルド時ハイライトに対応し、行番号、ファイル名（`file`）、行番号非表示（`nolines`）、差分・強調注釈、ぶら下げインデント折り返し（`wrap`）、折りたたみ（`collapse`）を備えています。

### 差分・行強調・単語強調

```ts file="config.ts"
// [!code word:everforest]
export const SITE = {
  website: "https://blog.sylvan.me/",
  themeScheme: "everforest", // [!code highlight]
  timezone: "Asia/Bangkok", // [!code --]
  timezone: "Asia/Shanghai", // [!code ++]
} as const;
```

### 短いコマンド（`nolines`）

```bash nolines
pnpm run dev
pnpm img
pnpm run ci
```

### 自動折り返し（`wrap`）

```ts wrap file="query.ts"
export const buildEndpoint = (base: string, params: Record<string, string>) => `${base}?${new URLSearchParams({ strict: "true", category: "Comments", ...params }).toString()}`;
```

### 折りたたみと横スクロール（`collapse`）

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

## 図表（Merloom）

`mermaid` ブロックは [Merloom](https://github.com/Sylvan-Cheng/merloom) によってビルド時にインライン `<style>` なしの SVG へ変換され、`--diagram-*` CSS 変数で 9 テーマすべてに自動追従します。

### リリースフロー（セマンティック配色）

```mermaid
graph LR
    Dev[dev で開発] --> CI[pnpm run ci]
    CI --> Merge[main へマージ]
    Merge --> Verify{Actions verify}
    Verify -->|成功| Deploy[VPS へ rsync]
    Verify -->|失敗| Fix[修正して再試行]
    Fix --> Dev

    classDef ok fill:var(--diagram-success),color:var(--diagram-bg)
    classDef info fill:var(--diagram-info),color:var(--diagram-bg)
    classDef warn fill:var(--diagram-warning),color:var(--diagram-bg)
    class Deploy ok
    class Dev,CI,Merge,Verify info
    class Fix warn
```

### シーケンス図

```mermaid
sequenceDiagram
    participant Browser as ブラウザ
    participant Caddy as Caddy VPS
    participant Giscus as giscus.app
    participant GitHub as GitHub API
    Browser->>Caddy: 記事 HTML と静的資産を要求
    Caddy-->>Browser: 静的ページとキャッシュ済みフォントを返却
    Browser->>Giscus: preconnect とアイドル時マウント
    Giscus->>GitHub: 対応する Discussion を取得
    GitHub-->>Giscus: コメントデータを返却
    Giscus-->>Browser: iframe を描画
```

### 状態遷移図

```mermaid
stateDiagram-v2
    [*] --> Loading
    Loading --> Ready: iframe 読み込み完了
    Loading --> Error: スクリプトまたは通信エラー
    Error --> [*]
    Ready --> [*]
```

---

## 数式（KaTeX）

KaTeX のスタイルと主要 `.woff2` フォントは、数式を含む記事または `math: true` の記事でのみ読み込みます。インライン例：$E = mc^2$、オイラーの等式 $e^{i\pi} + 1 = 0$。

ガウス積分：

$$
\int_{0}^{\infty} e^{-x^2}\,dx = \frac{\sqrt{\pi}}{2}
$$

複数行揃え（マクスウェル方程式の微分形）：

$$
\begin{aligned}
\nabla \times \mathbf{B} - \frac{1}{c}\frac{\partial \mathbf{E}}{\partial t} &= \frac{4\pi}{c}\mathbf{J} \\
\nabla \cdot \mathbf{E} &= 4\pi\rho \\
\nabla \times \mathbf{E} + \frac{1}{c}\frac{\partial \mathbf{B}}{\partial t} &= \mathbf{0} \\
\nabla \cdot \mathbf{B} &= 0
\end{aligned}
$$

---

## 脚注と折りたたみパネル

GFM 脚注[^1]に対応しており、ホバーまたはクリックでその場にプレビューを表示し、末尾の一覧へ移動できます。[^2]

<details>
<summary>このページで有効なクライアントスクリプト</summary>

- `heading-copy.ts`：見出しアンカーリンクのコピーと読み上げ通知。
- `code-block.ts`：コピー、折り返し切り替え、折りたたみ開閉。
- `footnotes.ts`：脚注のインラインポップオーバー表示。
- `lightbox.ts`：PhotoSwipe ライトボックス（画像のある記事のみ読み込み）。
- `giscus.ts`：事前接続、アイドル／スクロール先読み、読み込み・失敗状態表示。

</details>

[^1]: 脚注番号と戻りリンクの `aria-label` は言語ごとに自動でローカライズされます。
[^2]: この記事は `PostEndMeta`、前後記事ナビゲーション、Giscus コメント欄の縦方向リズム確認も兼ねています。
