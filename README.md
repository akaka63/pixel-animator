# ドット絵アニメメーカー

[![CI](https://github.com/akaka63/pixel-animator/actions/workflows/ci.yml/badge.svg)](https://github.com/akaka63/pixel-animator/actions/workflows/ci.yml)

**デモ：** https://akaka63.github.io/pixel-animator/

ドット絵を複数枚描き、コマの切り替えで動きを確認するためのアプリです。
インストール・ログイン不要で、PC・スマートフォンのブラウザで動きます。

## 主な機能

- ペン・消去・塗りつぶし・スポイト
- 32色のパレットと任意の色
- コマの追加・複製・削除・並べ替え
- 前のコマを薄く表示（オニオンスキン）
- 元に戻す（Ctrl+Z）
- 1〜24コマ/秒のループ再生
- マス目の数の変更（8・16・24・32）

## 技術構成

- **TypeScript**（`strict` モード）／ フレームワークは使わず DOM API を直接操作
- **Vite**：開発サーバーと静的サイトのビルド
- **Vitest**：単体テスト
- **GitHub Actions**：push ごとに型チェック・テスト・ビルドを自動実行

## 構成

```
├── index.html          画面の構造
├── public/             アイコン
└── src/
    ├── main.ts         画面の操作（DOM の読み書き・イベント処理）
    ├── logic.ts        計算・判定（DOM に依存しない純粋な関数）
    ├── logic.test.ts   logic.ts の単体テスト
    ├── dom.ts          DOM の小さな補助関数
    ├── base.css        共通のスタイル（ライト／ダークモード対応）
    └── style.css       このアプリ固有のスタイル
```

計算・判定の部分は `logic.ts` に分け、ブラウザ無しでテストできるようにしています。テストしている主な処理：

- ブレゼンハムのアルゴリズムによる線の補間
- 塗りつぶし（フラッドフィル）
- マス目の拡大・縮小

## データの扱い

データベース・LocalStorage・Cookie・外部APIは使用しません。入力内容はページを開いている間のメモリにだけ保持され、再読み込みやタブを閉じると消えます。

## 動かし方

Node.js 20 以上が必要です。

```bash
npm install
npm run dev        # 開発サーバー（http://localhost:5173）
npm test           # 単体テスト
npm run typecheck  # 型チェック
npm run build      # dist/ に静的サイトを出力
```
