# PersonalHub-DataManager

PersonalHub が管理するメディア情報やコメント、YouTube データなどをブラウザから操作する React 製の管理画面です。データの永続化や業務ロジックは PersonalHub の Flask API が担当します。

## 主な機能

- ダッシュボード
- 動画・音楽データの一覧、詳細表示、登録、編集、削除
- コメントの一覧・管理
- 視聴履歴の一覧および動画ごとの詳細表示
- YouTube キャッシュの検索・閲覧
- あとでみる（Watch Later）の管理
- 語彙データの管理
- API 接続設定の確認

利用可能な操作は PersonalHub API の対応状況に依存します。

## 画面構成

| URL（配信ベースパス以下） | 内容 |
|---|---|
| `/` | ダッシュボード |
| `/videos` | 動画 |
| `/youtube-cache` | YouTube キャッシュ |
| `/watch-later` | あとでみる |
| `/musics` | 音楽 |
| `/comments` | コメント |
| `/watch-history` | 視聴履歴 |
| `/watch-history/:videoId` | 視聴履歴の動画別詳細 |
| `/vocabularies` | 語彙 |
| `/settings` | 設定 |

## 技術構成

- React
- JavaScript
- Vite
- CSS

## PersonalHub との連携

本アプリケーションは PersonalHub の Flask API と HTTP / JSON で通信します。データベースへ直接接続することはありません。

PersonalHub の開発環境では Flask サーバーをポート 5000 で起動し、通常は次のパスで配信します。

```text
http://localhost:5000/react/DataManager/
```

開発時の API 接続先は Vite の proxy 設定または環境変数 `VITE_API_BASE_URL` で調整します。通常の開発用 Flask サーバーは `http://localhost:5000` です。

## 開発環境

Node.js と npm を用意し、リポジトリのルートで実行します。

```bash
npm install
npm run dev
```

本番用ビルドと lint:

```bash
npm run build
npm run lint
```

ビルド成果物は Vite の設定に従って出力されます。PersonalHub で利用する場合は、PersonalHub 側の React 配信先に配置してください。

## ディレクトリ構成

```text
src/
├── api/        # Flask API との通信
├── features/   # データ種別・機能ごとの画面とロジック
├── shared/     # 共通 UI・ユーティリティ
├── App.jsx     # 画面構成・ナビゲーション
└── main.jsx    # エントリーポイント
```

## 開発方針

- API 通信と UI を分離する
- データ種別ごとの機能を `features/` 以下に整理する
- Flask API の仕様を正として、フロントエンド側で独自の永続化を行わない
- API エラーや読み込み状態を画面上で適切に扱う
- PersonalHub 本体との接続を前提に、配信パスと API の動作を確認する

## 関連プロジェクト

- [PersonalHub](https://github.com/SatoshiOhashi1998/PersonalHub) — Flask API・データ管理バックエンド
- [PersonalHub-MediaPlayer](https://github.com/SatoshiOhashi1998/PersonalHub-MediaPlayer) — メディア再生 UI
