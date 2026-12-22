=== Rolecake ===
Contributors: pixelium, hiroshisato
Tags: user-role, role-editor, capabilities, permissions, dataviews
Requires at least: 6.8
Tested up to: 7.2
Requires PHP: 8.0
Stable tag: 1.0.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

WordPress のユーザーロールと権限（Capability）を DataViews と公式デザインシステムで管理するプラグインです。

== Description ==

Rolecake は WordPress のユーザーロールと権限を管理画面から編集・比較・確認するためのプラグインです。`@wordpress/dataviews`、`@wordpress/components`、`@wordpress/ui`、`@wordpress/admin-ui` を使って画面を構成しています。

管理画面の「ユーザー > Rolecake」から開けます。利用には `manage_options` と `promote_users` の両方の権限が必要です。

= 主な機能 =

* ロールごとの権限編集: 権限を DataViews の一覧で検索し、カテゴリ・リスク度・付与状態で絞り込めます。複数項目を選んで一括で許可・解除することもできます。
* 変更差分の確認と保存: 権限の切り替えはすぐに反映されず、未保存の変更としてまとまります。保存前に追加・解除の一覧を確認し、メモを添えて確定できます。
* 管理者ロールの保護と高リスク権限の警告: `administrator` ロールの直接変更はロックされます。管理者以外のロールに `unfiltered_html` や `edit_plugins` のように影響範囲が大きい権限を追加するときは、保存前に確認メッセージを表示します。
* カスタムロールとカスタム権限: 既存ロールを複製して新しいロールを作成できます。WordPress 標準ロールを初期状態の権限へ戻す操作や、独自スラッグのカスタム権限の追加にも対応しています。
* ロール比較マトリクス: 複数のロールを横に並べて権限の違いを確認できます。差分がある権限だけを表示する絞り込みや、セルをクリックしての切り替えができます。
* ユーザー別のロールと個別上書き: 主ロールに加えて追加ロールを割り当てられます。特定の権限だけをユーザー単位で個別に許可・拒否し、ロール由来と個別上書きを合わせた実効権限を確認できます。
* 監査ログとロールバック: ロールや権限の変更履歴を記録します。権限更新の履歴から、変更前の状態へ戻すことができます。
* コード出力と JSON インポート: 現在のロール構成を WordPress PHP（`add_role` / `add_cap`）、WP-CLI コマンド、JSON 形式で出力できます。出力した JSON からの復元にも対応しています。

= REST API =

Rolecake は `rolecake/v1` 名前空間で以下のエンドポイントを提供します。いずれの操作も `manage_options` と `promote_users` 権限を持つログインユーザーだけが実行できます。

* `GET /wp-json/rolecake/v1/roles`: 登録済みロールと付与済み権限の一覧を取得します。
* `POST /wp-json/rolecake/v1/roles`: 新しいカスタムロールを作成します。
* `PUT /wp-json/rolecake/v1/roles/{slug}`: 指定したロールの権限を更新します。`administrator` ロールは変更できません。
* `DELETE /wp-json/rolecake/v1/roles/{slug}`: カスタムロールを削除します。WordPress 標準ロールは削除できません。
* `GET /wp-json/rolecake/v1/audit-log`: 記録された監査ログを取得します。

== Installation ==

1. GitHub リポジトリまたはリリースから `pxlm-rolecake` を取得し、`wp-content/plugins/pxlm-rolecake` に配置します。管理画面の「プラグイン > 新規プラグインを追加 > プラグインのアップロード」から ZIP ファイルをアップロードする方法も使えます。
2. ソースコードからビルドする場合は、プラグインディレクトリで `npm install` と `npm run build` を実行します。
3. 管理画面の「プラグイン」一覧から Rolecake を有効化します。
4. 左メニューの「ユーザー > Rolecake」を開いて利用を開始します。

== Frequently Asked Questions ==

= 管理者ロール（administrator）の権限を変更できますか？ =

誤操作で管理画面に入れなくなるのを防ぐため、`administrator` ロールの直接編集はロックしています。管理者と同等の権限をベースに調整したい場合は、ロールの「複製」から新しいカスタムロールを作成してください。

= WordPress 標準ロールの権限を元に戻せますか？ =

はい。`editor`、`author`、`contributor`、`subscriber` については、ロール編集画面の「WP初期値に戻す」から WordPress 標準の権限構成へ戻せます。変更は差分確認画面で確定した時点で反映されます。

= カスタムロールを削除すると、そのロールを持っていたユーザーはどうなりますか？ =

主ロールとして割り当てられていたユーザーは `subscriber`（購読者）へ移行され、追加ロールとして割り当てられていた場合は一覧から外れます。WordPress 標準の5つのロールは削除できません。

= 設定を別の環境へ移行できますか？ =

「履歴・出力」画面から JSON 形式でエクスポートし、移行先の環境でインポートできます。Git で構成を管理したい場合は、同じ画面から `functions.php` や `mu-plugins` 向けの PHP コード、または WP-CLI コマンドを出力できます。

== Changelog ==

= 1.0.0 =

* 初回リリース。
* `@wordpress/dataviews`、`@wordpress/components`、`@wordpress/ui`、`@wordpress/admin-ui` によるロール・権限管理画面を実装。
* ロール比較マトリクス、ユーザー別の追加ロール・個別オーバーライド、監査ログ、PHP / WP-CLI / JSON エクスポート機能を追加。
* `rolecake/v1` REST API と WordPress Coding Standards（WPCS）による PHP チェックを整備。
