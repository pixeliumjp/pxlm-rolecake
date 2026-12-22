export type CapabilityGroupId =
  | 'posts'
  | 'pages'
  | 'media'
  | 'themes'
  | 'plugins'
  | 'users'
  | 'core'
  | 'custom';

export type RiskLevel = 'low' | 'medium' | 'high';

export interface CapabilityDef {
  slug: string;
  group: CapabilityGroupId;
  label: string;
  desc: string;
  risk: RiskLevel;
  riskNote?: string;
  deprecated?: boolean;
}

export interface RoleDef {
  slug: string;
  name: string;
  desc: string;
  isCore: boolean;
  isProtected: boolean;
  caps: string[];
}

export interface UserRecord {
  id: string;
  name: string;
  username: string;
  email: string;
  primaryRole: string;
  extraRoles: string[];
  grantCaps: string[];
  denyCaps: string[];
  lastActive: string;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  target: string;
  roleSlug?: string;
  snapshotBefore?: string[];
  note: string;
  diff: {
    added: string[];
    removed: string[];
  };
}

export interface RolecakeState {
  capabilities: CapabilityDef[];
  roles: RoleDef[];
  users: UserRecord[];
  auditLog: AuditEntry[];
}

export const CAPABILITY_GROUPS: { id: CapabilityGroupId; label: string; desc: string }[] = [
  { id: 'posts', label: '投稿・記事', desc: '投稿記事の作成・公開・編集・削除およびカテゴリー管理' },
  { id: 'pages', label: '固定ページ', desc: '固定ページの作成・公開・編集・削除' },
  { id: 'media', label: 'メディア・コメント', desc: 'ファイルアップロードとコメント承認・モデレーション' },
  { id: 'themes', label: '外観・テーマ', desc: 'テーマの切り替え・インストール・カスタマイザー編集' },
  { id: 'plugins', label: 'プラグイン', desc: 'プラグインの有効化・インストール・更新・コード編集' },
  { id: 'users', label: 'ユーザー管理', desc: 'ユーザーの閲覧・追加・編集・権限昇格・削除' },
  { id: 'core', label: 'システム・設定', desc: 'サイト設定、コア更新、インポート/エクスポート等の高権限' },
  { id: 'custom', label: 'カスタム権限', desc: 'プラグインや独自機能向けに定義されたカスタム Capability' },
];

export const GROUP_LABEL_MAP: Record<CapabilityGroupId, string> = Object.fromEntries(
  CAPABILITY_GROUPS.map((g) => [g.id, g.label])
) as Record<CapabilityGroupId, string>;

export const DEFAULT_CAPABILITIES: CapabilityDef[] = [
  // Posts
  { slug: 'read', group: 'posts', label: 'ダッシュボード閲覧', desc: '管理画面の基本ページおよび公開済みコンテンツの閲覧', risk: 'low' },
  { slug: 'edit_posts', group: 'posts', label: '自分の投稿を編集', desc: '自分の投稿を下書き作成・編集できる', risk: 'low' },
  { slug: 'edit_others_posts', group: 'posts', label: '他人の投稿を編集', desc: '他のユーザーが作成した投稿を編集できる', risk: 'medium' },
  { slug: 'edit_published_posts', group: 'posts', label: '公開済み投稿を編集', desc: 'すでに公開されている投稿内容を修正できる', risk: 'low' },
  { slug: 'publish_posts', group: 'posts', label: '投稿を公開', desc: '下書きやレビュー待ちの投稿を公開状態にできる', risk: 'medium' },
  { slug: 'delete_posts', group: 'posts', label: '自分の投稿を削除', desc: '自分の未公開投稿をゴミ箱へ移動・削除できる', risk: 'low' },
  { slug: 'delete_others_posts', group: 'posts', label: '他人の投稿を削除', desc: '他ユーザーの投稿を削除できる', risk: 'medium' },
  { slug: 'delete_published_posts', group: 'posts', label: '公開済み投稿を削除', desc: '公開中の投稿を削除できる', risk: 'medium' },
  { slug: 'delete_private_posts', group: 'posts', label: '非公開投稿を削除', desc: '非公開設定の投稿を削除できる', risk: 'medium' },
  { slug: 'edit_private_posts', group: 'posts', label: '非公開投稿を編集', desc: '非公開設定の投稿を編集できる', risk: 'medium' },
  { slug: 'read_private_posts', group: 'posts', label: '非公開投稿を閲覧', desc: '非公開に設定された投稿を閲覧できる', risk: 'low' },
  { slug: 'manage_categories', group: 'posts', label: 'カテゴリー・タグ管理', desc: 'カテゴリーやタグの追加・編集・削除を行う', risk: 'low' },

  // Pages
  { slug: 'edit_pages', group: 'pages', label: '固定ページを編集', desc: '自分の固定ページを作成・編集できる', risk: 'low' },
  { slug: 'edit_others_pages', group: 'pages', label: '他人の固定ページを編集', desc: '他ユーザーが作成した固定ページを編集できる', risk: 'medium' },
  { slug: 'edit_published_pages', group: 'pages', label: '公開済み固定ページを編集', desc: '公開中の固定ページ内容を修正できる', risk: 'medium' },
  { slug: 'publish_pages', group: 'pages', label: '固定ページを公開', desc: '固定ページを一般公開できる', risk: 'medium' },
  { slug: 'delete_pages', group: 'pages', label: '自分の固定ページを削除', desc: '自分の固定ページを削除できる', risk: 'low' },
  { slug: 'delete_others_pages', group: 'pages', label: '他人の固定ページを削除', desc: '他ユーザーの固定ページを削除できる', risk: 'medium' },
  { slug: 'delete_published_pages', group: 'pages', label: '公開済み固定ページを削除', desc: '公開中の固定ページを削除できる', risk: 'medium' },
  { slug: 'delete_private_pages', group: 'pages', label: '非公開固定ページを削除', desc: '非公開の固定ページを削除できる', risk: 'medium' },
  { slug: 'edit_private_pages', group: 'pages', label: '非公開固定ページを編集', desc: '非公開の固定ページを編集できる', risk: 'medium' },
  { slug: 'read_private_pages', group: 'pages', label: '非公開固定ページを閲覧', desc: '非公開の固定ページを閲覧できる', risk: 'low' },

  // Media & Comments
  { slug: 'upload_files', group: 'media', label: 'ファイルアップロード', desc: 'メディアライブラリへ画像やPDF等をアップロードできる', risk: 'low' },
  { slug: 'moderate_comments', group: 'media', label: 'コメントを管理', desc: 'コメントの承認・返信・スパム判定・削除を行う', risk: 'low' },
  { slug: 'unfiltered_upload', group: 'media', label: '制限なしアップロード', desc: '許可MIMEタイプ外のファイルをアップロードできる', risk: 'high', riskNote: '実行可能ファイルや危険な形式のアップロードにつながる恐れがあります。' },

  // Themes
  { slug: 'edit_theme_options', group: 'themes', label: 'テーマ設定・メニュー編集', desc: 'ウィジェット、メニュー、外観カスタマイズを変更できる', risk: 'medium' },
  { slug: 'switch_themes', group: 'themes', label: 'テーマを切り替え', desc: '有効化するWordPressテーマを変更できる', risk: 'medium' },
  { slug: 'install_themes', group: 'themes', label: 'テーマをインストール', desc: '新規テーマを追加・アップロードできる', risk: 'high', riskNote: '任意のPHPコードを含むテーマをインストールできます。' },
  { slug: 'update_themes', group: 'themes', label: 'テーマを更新', desc: 'インストール済みテーマを最新バージョンへ更新する', risk: 'medium' },
  { slug: 'delete_themes', group: 'themes', label: 'テーマを削除', desc: '未使用テーマをサーバーから削除する', risk: 'medium' },
  { slug: 'edit_themes', group: 'themes', label: 'テーマコードを直接編集', desc: '管理画面からテーマのPHP/CSSファイルを直接書き換える', risk: 'high', riskNote: '任意のPHPコード実行（RCE）に直結する非常に強い権限です。' },

  // Plugins
  { slug: 'activate_plugins', group: 'plugins', label: 'プラグインを有効化/停止', desc: 'インストール済みプラグインのON/OFFを切り替える', risk: 'high', riskNote: 'セキュリティ系プラグインの停止などサイト全体に影響します。' },
  { slug: 'install_plugins', group: 'plugins', label: 'プラグインをインストール', desc: '新規プラグインを追加・ZIPアップロードできる', risk: 'high', riskNote: '任意のPHPコード実行が可能になる高リスク権限です。' },
  { slug: 'update_plugins', group: 'plugins', label: 'プラグインを更新', desc: 'プラグインのアップデートを実行できる', risk: 'medium' },
  { slug: 'delete_plugins', group: 'plugins', label: 'プラグインを削除', desc: 'プラグインをサーバーからアンインストールする', risk: 'high', riskNote: 'サイト機能停止やデータ損失を引き起こす可能性があります。' },
  { slug: 'edit_plugins', group: 'plugins', label: 'プラグインコードを直接編集', desc: '管理画面からプラグインのPHPソースを直接書き換える', risk: 'high', riskNote: '任意のサーバー側コード実行が可能な最高危険度権限です。' },

  // Users
  { slug: 'list_users', group: 'users', label: 'ユーザー一覧を閲覧', desc: '登録済みユーザーの一覧と基本情報を確認できる', risk: 'low' },
  { slug: 'create_users', group: 'users', label: '新規ユーザーを作成', desc: '新しいユーザーアカウントを発行できる', risk: 'medium' },
  { slug: 'edit_users', group: 'users', label: 'ユーザー情報を編集', desc: '他ユーザーのプロフィールやパスワードを変更できる', risk: 'high', riskNote: '管理者パスワードの変更などアカウント乗っ取りに悪用され得ます。' },
  { slug: 'promote_users', group: 'users', label: 'ロールを変更・昇格', desc: 'ユーザーのロールを変更（権限昇格含む）できる', risk: 'high', riskNote: '自身や他者を管理者に昇格できるため慎重な付与が必要です。' },
  { slug: 'remove_users', group: 'users', label: 'サイトからユーザー除外', desc: 'マルチサイト構成でユーザーをサイトから除外する', risk: 'medium' },
  { slug: 'delete_users', group: 'users', label: 'ユーザーを削除', desc: 'ユーザーアカウントを完全に削除できる', risk: 'high', riskNote: 'アカウントおよび紐づくコンテンツが失われる可能性があります。' },

  // Core & Settings
  { slug: 'manage_options', group: 'core', label: '一般・サイト設定を管理', desc: '一般設定、パーマリンク、各種プラグイン設定を変更できる', risk: 'high', riskNote: 'サイトURLや新規登録デフォルトロール等の根幹設定を変更できます。' },
  { slug: 'unfiltered_html', group: 'core', label: '制限なしHTML / Script記述', desc: '記事やコメントに <script> や <iframe> をサニタイズなしで挿入', risk: 'high', riskNote: 'XSSのリスクがあるため信頼できる編集者のみ推奨。' },
  { slug: 'update_core', group: 'core', label: 'WordPress本体を更新', desc: 'WordPressコアのバージョンアップを実行できる', risk: 'high', riskNote: 'サイト全体の動作に影響するシステム更新権限です。' },
  { slug: 'import', group: 'core', label: 'コンテンツをインポート', desc: '外部データ（XML/CSV等）をサイトへ取り込む', risk: 'medium' },
  { slug: 'export', group: 'core', label: 'コンテンツをエクスポート', desc: '投稿や固定ページの全データをXML出力する', risk: 'medium' },
  { slug: 'view_site_health_checks', group: 'core', label: 'サイトヘルスを閲覧', desc: 'サーバー環境・PHPバージョン・診断情報を閲覧できる', risk: 'low' },
  { slug: 'edit_dashboard', group: 'core', label: 'ダッシュボードを編集', desc: 'ダッシュボードウィジェットの構成を変更できる', risk: 'low' },
  { slug: 'manage_links', group: 'core', label: 'リンク集を管理（非推奨）', desc: '旧WordPressリンクマネージャー機能', risk: 'low', deprecated: true },

  // Custom capabilities
  { slug: 'manage_seo_settings', group: 'custom', label: 'SEO全体設定を管理', desc: 'サイトマップ、OGP、構造化データ等のSEO設定を変更できる', risk: 'medium' },
  { slug: 'edit_seo_meta', group: 'custom', label: '記事ごとのSEOメタ編集', desc: 'タイトルタグ・メタディスクリプション・noindexを設定できる', risk: 'low' },
  { slug: 'view_analytics_reports', group: 'custom', label: 'アクセス解析レポート閲覧', desc: '管理画面内のPV・コンバージョンレポートを閲覧できる', risk: 'low' },
];

const ALL_CAPS = DEFAULT_CAPABILITIES.map((c) => c.slug);

export const WP_DEFAULT_ROLE_CAPS: Record<string, string[]> = {
  administrator: [...ALL_CAPS],
  editor: [
    'read', 'edit_posts', 'edit_others_posts', 'edit_published_posts', 'publish_posts',
    'delete_posts', 'delete_others_posts', 'delete_published_posts', 'delete_private_posts',
    'edit_private_posts', 'read_private_posts', 'manage_categories',
    'edit_pages', 'edit_others_pages', 'edit_published_pages', 'publish_pages',
    'delete_pages', 'delete_others_pages', 'delete_published_pages', 'delete_private_pages',
    'edit_private_pages', 'read_private_pages',
    'upload_files', 'moderate_comments', 'unfiltered_html', 'manage_links',
    'edit_seo_meta', 'view_analytics_reports',
  ],
  author: [
    'read', 'edit_posts', 'edit_published_posts', 'publish_posts',
    'delete_posts', 'delete_published_posts', 'upload_files', 'edit_seo_meta',
  ],
  contributor: ['read', 'edit_posts', 'delete_posts'],
  subscriber: ['read'],
};

export function createInitialState(): RolecakeState {
  return {
    capabilities: DEFAULT_CAPABILITIES.map((c) => ({ ...c })),
    roles: [
      {
        slug: 'administrator',
        name: '管理者',
        desc: 'サイトのすべての機能・設定・ユーザー管理にアクセスできる最上位ロール',
        isCore: true,
        isProtected: true,
        caps: [...WP_DEFAULT_ROLE_CAPS.administrator],
      },
      {
        slug: 'editor',
        name: '編集者',
        desc: '全ユーザーの投稿・固定ページの公開や編集、コメント管理を担当',
        isCore: true,
        isProtected: false,
        caps: [...WP_DEFAULT_ROLE_CAPS.editor],
      },
      {
        slug: 'author',
        name: '投稿者',
        desc: '自分の記事の執筆・公開・画像アップロードのみ可能',
        isCore: true,
        isProtected: false,
        caps: [...WP_DEFAULT_ROLE_CAPS.author],
      },
      {
        slug: 'contributor',
        name: '寄稿者',
        desc: '記事の下書き作成のみ可能（公開には編集者の承認が必要）',
        isCore: true,
        isProtected: false,
        caps: [...WP_DEFAULT_ROLE_CAPS.contributor],
      },
      {
        slug: 'subscriber',
        name: '購読者',
        desc: 'プロフィール管理と閲覧のみの最小権限ロール',
        isCore: true,
        isProtected: false,
        caps: [...WP_DEFAULT_ROLE_CAPS.subscriber],
      },
      {
        slug: 'seo_manager',
        name: 'SEOマネージャー',
        desc: '記事・固定ページのSEOメタ情報とサイトマップ設定を管理するカスタムロール',
        isCore: false,
        isProtected: false,
        caps: [
          'read', 'edit_posts', 'edit_others_posts', 'edit_published_posts',
          'edit_pages', 'edit_others_pages', 'edit_published_pages',
          'manage_categories', 'manage_seo_settings', 'edit_seo_meta', 'view_analytics_reports',
        ],
      },
    ],
    users: [
      {
        id: 'u1', name: '佐藤 健太', username: 'k.sato', email: 'kenta.sato@example.jp',
        primaryRole: 'administrator', extraRoles: [], grantCaps: [], denyCaps: [],
        lastActive: '5分前',
      },
      {
        id: 'u2', name: '鈴木 美咲', username: 'm.suzuki', email: 'misaki.suzuki@example.jp',
        primaryRole: 'editor', extraRoles: ['seo_manager'], grantCaps: ['view_site_health_checks'], denyCaps: ['unfiltered_html'],
        lastActive: '28分前',
      },
      {
        id: 'u3', name: '田中 蓮', username: 'r.tanaka', email: 'ren.tanaka@example.jp',
        primaryRole: 'author', extraRoles: [], grantCaps: ['manage_categories'], denyCaps: [],
        lastActive: '2時間前',
      },
      {
        id: 'u4', name: '高橋 結衣', username: 'y.takahashi', email: 'yui.takahashi@example.jp',
        primaryRole: 'seo_manager', extraRoles: [], grantCaps: [], denyCaps: [],
        lastActive: '昨日',
      },
      {
        id: 'u5', name: '伊藤 翔太', username: 's.ito', email: 'shota.ito@example.jp',
        primaryRole: 'contributor', extraRoles: [], grantCaps: ['upload_files'], denyCaps: [],
        lastActive: '3日前',
      },
      {
        id: 'u6', name: '山本 さくら', username: 's.yamamoto', email: 'sakura.yamamoto@example.jp',
        primaryRole: 'subscriber', extraRoles: [], grantCaps: [], denyCaps: [],
        lastActive: '1週間前',
      },
    ],
    auditLog: [
      {
        id: 'log-init-2',
        timestamp: new Date(Date.now() - 1000 * 60 * 42).toISOString(),
        actor: '佐藤 健太 (administrator)',
        action: 'ユーザー個別権限を更新',
        target: '鈴木 美咲 (m.suzuki)',
        note: 'セキュリティポリシーにより編集者から unfiltered_html を個別拒否',
        diff: { added: ['view_site_health_checks'], removed: ['unfiltered_html'] },
      },
      {
        id: 'log-init-1',
        timestamp: new Date(Date.now() - 1000 * 60 * 180).toISOString(),
        actor: '佐藤 健太 (administrator)',
        action: 'カスタムロールを作成',
        target: 'SEOマネージャー (seo_manager)',
        note: '外部SEOパートナー向けに記事編集とSEO設定のみを付与',
        diff: { added: ['manage_seo_settings', 'edit_seo_meta', 'view_analytics_reports'], removed: [] },
      },
    ],
  };
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_\s-]/g, '')
    .replace(/[\s-]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export function formatRelativeTime(iso: string): string {
  try {
    const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
    if (diffSec < 60) return 'たった今';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}分前`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}時間前`;
    const d = new Date(iso);
    return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  } catch {
    return iso;
  }
}
