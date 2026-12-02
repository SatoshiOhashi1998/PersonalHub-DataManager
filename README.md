# PersonalHub-DataManager

PersonalHub のデータをブラウザから閲覧・登録・編集・削除するための、個人利用向けデータ管理フロントエンドです。

## 概要

本アプリケーションは React を使用したフロントエンドとして開発し、データの永続化や業務ロジックは Flask 製バックエンド API に委譲します。

主な目的は、PersonalHub が保持する複数種類のデータを一元的に扱える管理画面を提供することです。

## 主な機能

初期開発では、次のデータを管理対象とします。

- 動画（Videos）
- 音楽（Musics）
- コメント（Comments）
- 単語・語彙（Vocabularies）

各データについて、バックエンド API が対応する範囲で次の操作を提供する予定です。

- 一覧表示・検索
- 詳細表示
- 新規登録
- 内容の編集
- 削除

※ 対応する検索条件、表示項目、入力項目は、Flask API の仕様とデータモデルを確認しながら実装します。

## 技術構成

### フロントエンド

- React
- Vite
- JavaScript
- CSS

### バックエンド

- Flask
- PersonalHub の既存データベースおよび API

バックエンドリポジトリ: [my-flask-app](https://github.com/SatoshiOhashi1998/my-flask-app)

## アーキテクチャ

```text
Browser
  |
  v
PersonalHub-DataManager (React)
  |
  | HTTP / JSON
  v
my-flask-app (Flask API)
  |
  v
PersonalHub Database
```

フロントエンドからデータベースへ直接接続せず、データの取得・更新は Flask API 経由で行います。

## 開発環境

Node.js と npm をインストールしたうえで、プロジェクトのルートディレクトリから以下を実行します。

```bash
npm install
npm run dev
```

> 初期セットアップ前のため、利用可能な npm scripts や環境変数の設定方法は、アプリケーションの実装に合わせて追記します。

## API 接続設定

フロントエンドは Flask API を利用します。開発環境・本番環境ごとの API のベース URL は、環境変数で管理する方針です。

具体的な環境変数名、CORS 設定、認証方式などは、バックエンドの実際の設定を確認したうえで定義します。秘密情報や個人用の認証情報をソースコードに直接記述しないでください。

## 開発方針

- UI と API 通信処理を分離する
- API 呼び出しを共通化し、エラー処理を一元管理する
- データ種別ごとの画面・操作を機能単位で整理する
- Flask API の仕様に沿って入力値を検証する
- 個人利用を前提に、必要な機能から段階的に実装する

## ステータス

現在、YouTube動画キャッシュの一覧表示・検索・詳細表示を実装しています。

### YouTubeキャッシュ

- 動画・チャンネルのキャッシュ件数表示
- 動画ID・タイトル・チャンネル名による検索
- ページネーション付き一覧表示
- 動画キャッシュの詳細表示

利用する Flask API:

- `GET /api/youtube/cache/videos`
- `GET /api/youtube/cache/videos/<video_id>`

一覧APIは `page`、`per_page`、`q` クエリパラメータに対応します。
