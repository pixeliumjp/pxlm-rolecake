# Contributing to Rolecake (`pxlm-rolecake`)

不具合修正・機能要望・機能追加は、原則すべて **GitHub Issue と Pull Request（PR）** で管理します。

## 開発フロー
1. **Issue を起票する**:
   - 不具合は `Bug Report`、機能要望・改善は `Feature Request` テンプレートで作成します。
2. **作業ブランチを作成する**:
   - `main` から `feat/<issue-number>-<slug>` または `fix/<issue-number>-<slug>` を切ります。
3. **コーディング規約・ビルド検証**:
   - PHP: `composer run phpcs`（WordPress Coding Standards に準拠、自動整形は `composer run phpcbf`）
   - Frontend: `npm run build`（TypeScript 型チェック + Vite ビルド）
4. **Pull Request を作成する**:
   - PR 本文に `Closes #<issue-number>` を記載し、CI（WPCS + Frontend Build）の通過を確認してからマージします。
