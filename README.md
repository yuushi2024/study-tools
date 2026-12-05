# まなびの道具箱（study-tools）

学習・作業用のシンプルなWebツール集です。HTML / CSS / JavaScript だけで動く静的サイトで、ビルドは不要です。

公開ページ: <https://yuushi2024.github.io/study-tools/>

## 収録しているツール

| ページ | 内容 |
| --- | --- |
| `index.html` | トップページ（サイトの説明・各ツールへの入口・データの扱い） |
| `timer.html` | 勉強タイマー（ポモドーロ／タイマー／ストップウォッチ、Web Audioの終了チャイム、今日の集中記録） |
| `counter.html` | 文字数カウント（総文字数・空白除く・行数・段落数・英単語数・バイト数・読了時間・400字詰め原稿用紙換算） |
| `convert.html` | 単位変換（長さ・重さ・データ容量1000進/1024進・温度）と進数変換（2/8/10/16進、BigIntで桁落ちなし） |
| `cards.html` | 暗記カード（表裏のめくり、覚えた／もう一回の仕分け、復習モード、自作デッキ・一括登録、サンプル4デッキ） |

## 構成

```
.
├── index.html
├── timer.html
├── counter.html
├── convert.html
├── cards.html
├── 404.html
├── assets/
│   ├── style.css      # 共通デザイン（紙と方眼ノートの質感）
│   ├── common.js      # 共通処理（localStorage、タブ、コピー、トースト）
│   ├── timer.js
│   ├── counter.js
│   ├── convert.js
│   ├── cards.js
│   ├── favicon.svg
│   └── fonts/
│       ├── shippori-mincho-600-subset.woff2  # 見出し用の明朝体（サブセット）
│       └── OFL.txt                            # 上記フォントのライセンス
├── robots.txt
├── sitemap.xml
└── README.md
```

## ローカルで動かす

```sh
python3 -m http.server 8000
# http://localhost:8000/
```

`file://` で直接開いても動きます（localStorage が使えない環境では、その場のセッション内だけ保持します）。

## 公開

### GitHub Pages

1. リポジトリの Settings → Pages
2. Source: `Deploy from a branch`、Branch: `main` / `(root)`
3. `https://yuushi2024.github.io/study-tools/` で公開

※ `sitemap.xml` と `robots.txt` はこのURLを前提にしています。別のURLで公開する場合は書き換えてください。

### Cloudflare Pages

- Framework preset: `None`
- Build command: なし
- Build output directory: `/`（リポジトリ直下）

## 設計メモ

- 外部への通信はゼロです。CDN・Webフォント・解析タグ・広告は使っていません。
- 見出しの明朝体は「Shippori Mincho」の見出し用サブセット（約33KB）を同梱しています（SIL Open Font License 1.1、`assets/fonts/OFL.txt`）。
- 入力内容は `localStorage` にだけ保存します（キーは `study-tools:*`）。
- デザインは、日本の文房具・方眼ノート・紙とインクを意識したオフホワイト＋紺・深緑・朱色の配色です。
- スマートフォン（幅360px程度）とChromebook（横長）の両方で使えるようにしています。

## ライセンス

- コード: 個人利用のためのリポジトリです。ライセンスは設定していません。
- `assets/fonts/shippori-mincho-600-subset.woff2`: SIL Open Font License 1.1（`assets/fonts/OFL.txt`）。
