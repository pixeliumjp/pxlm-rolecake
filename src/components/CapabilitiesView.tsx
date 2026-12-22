import { useMemo, useState } from 'react';
import {
  DataViews,
  filterSortAndPaginate,
  type Action,
  type Field,
  type View,
} from '@wordpress/dataviews';
import { SelectControl, ToggleControl } from '@wordpress/components';
import {
  Badge,
  Button,
  Card,
  Icon,
  Meter,
  Notice,
  Stack,
  Text,
} from '@wordpress/ui';
import {
  check,
  copy,
  lock,
  pencil,
  plus,
  reset,
  trash,
} from '@wordpress/icons';
import {
  CAPABILITY_GROUPS,
  GROUP_LABEL_MAP,
  WP_DEFAULT_ROLE_CAPS,
  type CapabilityDef,
  type RoleDef,
} from '../data/wpCatalog';

export interface CapabilityRow extends CapabilityDef {
  id: string;
  granted: boolean;
  wasGranted: boolean;
  diffState: 'added' | 'removed' | 'unchanged';
  statusKey: 'granted' | 'ungranted';
}

interface CapabilitiesViewProps {
  roles: RoleDef[];
  capabilities: CapabilityDef[];
  selectedRoleSlug: string;
  onSelectRole: (slug: string) => void;
  getStagedSet: (roleSlug: string) => Set<string>;
  getRoleDiff: (roleSlug: string) => { added: string[]; removed: string[] };
  getUsersCountForRole: (roleSlug: string) => number;
  onToggleCap: (roleSlug: string, capSlug: string) => void;
  onBulkSetCaps: (roleSlug: string, capSlugs: string[], grant: boolean) => void;
  onCloneRole: (roleSlug: string) => void;
  onEditRole: (roleSlug: string) => void;
  onResetRoleDefault: (roleSlug: string) => void;
  onDeleteRole: (roleSlug: string) => void;
  onAddCustomCap: () => void;
  onJumpToUsers: (roleSlug: string) => void;
}

const RISK_LABEL: Record<CapabilityDef['risk'], string> = {
  high: '高リスク',
  medium: '中',
  low: '標準',
};

const RISK_BADGE_INTENT: Record<CapabilityDef['risk'], 'high' | 'medium' | 'stable'> = {
  high: 'high',
  medium: 'medium',
  low: 'stable',
};

export function CapabilitiesView({
  roles,
  capabilities,
  selectedRoleSlug,
  onSelectRole,
  getStagedSet,
  getRoleDiff,
  getUsersCountForRole,
  onToggleCap,
  onBulkSetCaps,
  onCloneRole,
  onEditRole,
  onResetRoleDefault,
  onDeleteRole,
  onAddCustomCap,
  onJumpToUsers,
}: CapabilitiesViewProps) {
  const role = roles.find((r) => r.slug === selectedRoleSlug) ?? roles[0];
  const stagedSet = getStagedSet(role.slug);
  const origSet = useMemo(() => new Set(role.caps), [role.caps]);
  const roleDiff = getRoleDiff(role.slug);
  const userCount = getUsersCountForRole(role.slug);

  const [showDeprecated, setShowDeprecated] = useState(false);
  const [selection, setSelection] = useState<string[]>([]);
  const [view, setView] = useState<View>({
    type: 'table',
    search: '',
    page: 1,
    perPage: 15,
    sort: { field: 'group', direction: 'asc' },
    filters: [],
    titleField: 'label',
    descriptionField: 'desc',
    fields: ['slug', 'group', 'risk', 'granted'],
    layout: {
      density: 'balanced',
      enableMoving: false,
    },
  });

  const allRows: CapabilityRow[] = useMemo(() => {
    return capabilities
      .filter((c) => showDeprecated || !c.deprecated)
      .map((cap) => {
        const granted = stagedSet.has(cap.slug);
        const wasGranted = origSet.has(cap.slug);
        const diffState =
          granted !== wasGranted ? (granted ? 'added' : 'removed') : 'unchanged';
        return {
          ...cap,
          id: cap.slug,
          granted,
          wasGranted,
          diffState,
          statusKey: granted ? 'granted' : 'ungranted',
        };
      });
  }, [capabilities, showDeprecated, stagedSet, origSet]);

  const fields: Field<CapabilityRow>[] = useMemo(
    () => [
      {
        id: 'label',
        label: '権限名',
        enableGlobalSearch: true,
        enableSorting: true,
        getValue: ({ item }) => item.label,
        render: ({ item }) => (
          <Stack direction="row" gap="xs" align="center" wrap="wrap">
            <Text variant="body-md">{item.label}</Text>
            {item.diffState === 'added' && <Badge intent="stable">+ 追加</Badge>}
            {item.diffState === 'removed' && <Badge intent="high">- 解除</Badge>}
            {item.deprecated && <Badge intent="draft">非推奨</Badge>}
          </Stack>
        ),
      },
      {
        id: 'desc',
        label: '説明',
        enableGlobalSearch: true,
        enableSorting: false,
        getValue: ({ item }) => item.desc,
        render: ({ item }) => (
          <Stack direction="column" gap="xs">
            <Text variant="body-sm">{item.desc}</Text>
            {item.risk === 'high' && item.granted && !role.isProtected && item.riskNote && (
              <Text variant="body-sm">⚠ {item.riskNote}</Text>
            )}
          </Stack>
        ),
      },
      {
        id: 'slug',
        label: 'Capability スラッグ',
        enableGlobalSearch: true,
        enableSorting: true,
        getValue: ({ item }) => item.slug,
        render: ({ item }) => <code className="rolecake-code-slug">{item.slug}</code>,
      },
      {
        id: 'group',
        label: 'カテゴリ',
        enableSorting: true,
        elements: CAPABILITY_GROUPS.map((g) => ({ value: g.id, label: g.label })),
        filterBy: { operators: ['isAny'], isPrimary: true },
        getValue: ({ item }) => item.group,
        render: ({ item }) => (
          <Badge intent="informational">{GROUP_LABEL_MAP[item.group]}</Badge>
        ),
      },
      {
        id: 'risk',
        label: 'リスク度',
        enableSorting: true,
        elements: [
          { value: 'high', label: '高リスク' },
          { value: 'medium', label: '中' },
          { value: 'low', label: '標準' },
        ],
        filterBy: { operators: ['isAny'], isPrimary: true },
        getValue: ({ item }) => item.risk,
        render: ({ item }) => (
          <Badge intent={RISK_BADGE_INTENT[item.risk]}>{RISK_LABEL[item.risk]}</Badge>
        ),
      },
      {
        id: 'statusKey',
        label: '付与状態',
        enableSorting: false,
        elements: [
          { value: 'granted', label: '許可済み' },
          { value: 'ungranted', label: '未許可' },
        ],
        filterBy: { operators: ['is'], isPrimary: true },
        getValue: ({ item }) => item.statusKey,
      },
      {
        id: 'diffState',
        label: '変更差分',
        enableSorting: false,
        elements: [
          { value: 'added', label: '+ 追加予定' },
          { value: 'removed', label: '- 解除予定' },
          { value: 'unchanged', label: '変更なし' },
        ],
        filterBy: { operators: ['isAny'] },
        getValue: ({ item }) => item.diffState,
      },
      {
        id: 'granted',
        label: '許可',
        enableSorting: true,
        enableHiding: false,
        getValue: ({ item }) => (item.granted ? 1 : 0),
        render: ({ item }) => (
          <ToggleControl
            __nextHasNoMarginBottom
            label=""
            checked={item.granted}
            disabled={role.isProtected}
            onChange={() => onToggleCap(role.slug, item.slug)}
          />
        ),
      },
    ],
    [role.slug, role.isProtected, onToggleCap]
  );

  const { data: processedData, paginationInfo } = useMemo(
    () => filterSortAndPaginate(allRows, view, fields),
    [allRows, view, fields]
  );

  const actions: Action<CapabilityRow>[] = useMemo(() => {
    if (role.isProtected) {
      return [];
    }
    return [
      {
        id: 'grant-caps',
        label: '権限を許可',
        icon: check,
        supportsBulk: true,
        isEligible: (item) => !item.granted,
        callback: (items) => {
          onBulkSetCaps(
            role.slug,
            items.map((i) => i.slug),
            true
          );
          setSelection([]);
        },
      },
      {
        id: 'revoke-caps',
        label: '権限を解除',
        icon: trash,
        isDestructive: true,
        supportsBulk: true,
        isEligible: (item) => item.granted,
        callback: (items) => {
          onBulkSetCaps(
            role.slug,
            items.map((i) => i.slug),
            false
          );
          setSelection([]);
        },
      },
    ];
  }, [role.slug, role.isProtected, onBulkSetCaps]);

  const grantedCount = allRows.filter((r) => r.granted).length;
  const highRiskCount = allRows.filter((r) => r.granted && r.risk === 'high').length;
  const coveragePct = allRows.length > 0 ? Math.round((grantedCount / allRows.length) * 100) : 0;

  return (
    <div className="rolecake-editor-grid">
      {/* Desktop Roles Sidebar */}
      <aside className="rolecake-sidebar">
        <Card.Root>
          <Card.Header>
            <Stack direction="row" justify="space-between" align="center" gap="sm" style={{ width: '100%' }}>
              <Card.Title>ロール一覧 ({roles.length})</Card.Title>
              <Button variant="minimal" size="compact" onClick={onAddCustomCap}>
                <Button.Icon icon={plus} />
                権限追加
              </Button>
            </Stack>
          </Card.Header>
          <Card.Content>
            <Stack direction="column" gap="xs">
              {roles.map((r) => {
                const isActive = r.slug === role.slug;
                const rSet = getStagedSet(r.slug);
                const d = getRoleDiff(r.slug);
                const diffCount = d.added.length + d.removed.length;
                const pct = Math.round((rSet.size / Math.max(1, capabilities.length)) * 100);
                return (
                  <button
                    key={r.slug}
                    type="button"
                    onClick={() => {
                      onSelectRole(r.slug);
                      setSelection([]);
                    }}
                    className={`rolecake-role-item ${isActive ? 'is-active' : ''}`}
                  >
                    <Stack direction="column" gap="xs">
                      <Stack direction="row" justify="space-between" align="center" gap="xs">
                        <Stack direction="row" align="center" gap="xs">
                          <Text variant="heading-sm">{r.name}</Text>
                          {r.isProtected && <Icon icon={lock} size={14} />}
                          {!r.isCore && <Badge intent="informational">独自</Badge>}
                        </Stack>
                        {diffCount > 0 && <Badge intent="medium">{`変更 ${diffCount}`}</Badge>}
                      </Stack>
                      <Stack direction="row" justify="space-between" align="center" gap="xs">
                        <code className="rolecake-code-slug">{r.slug}</code>
                        <Text variant="body-sm">{`${rSet.size}権限 · ${getUsersCountForRole(r.slug)}名`}</Text>
                      </Stack>
                      <Meter.Root value={pct} min={0} max={100}>
                        <Meter.Track>
                          <Meter.Indicator tone={isActive ? 'brand' : 'neutral'} />
                        </Meter.Track>
                      </Meter.Root>
                    </Stack>
                  </button>
                );
              })}
            </Stack>
          </Card.Content>
        </Card.Root>
      </aside>

      {/* Main Capabilities Workspace */}
      <Stack direction="column" gap="lg" style={{ minWidth: 0 }}>
        {/* Mobile Role Switcher */}
        <div className="rolecake-mobile-role-select">
          <Card.Root>
            <Card.Content>
              <SelectControl
                __next40pxDefaultSize
                __nextHasNoMarginBottom
                label="編集するロールを選択"
                value={role.slug}
                options={roles.map((r) => {
                  const d = getRoleDiff(r.slug);
                  const count = d.added.length + d.removed.length;
                  return {
                    value: r.slug,
                    label: `${r.name} (${r.slug})${count > 0 ? ` — 未保存 ${count}件` : ''}`,
                  };
                })}
                onChange={(val) => {
                  onSelectRole(val);
                  setSelection([]);
                }}
              />
            </Card.Content>
          </Card.Root>
        </div>

        {/* Selected Role Overview Card */}
        <Card.Root>
          <Card.Content>
            <Stack direction="column" gap="md">
              <Stack direction="row" justify="space-between" align="flex-start" wrap="wrap" gap="md">
                <Stack direction="column" gap="xs" style={{ flex: '1 1 280px' }}>
                  <Stack direction="row" align="center" gap="sm" wrap="wrap">
                    <Text variant="heading-lg">{role.name}</Text>
                    <code className="rolecake-code-slug">{role.slug}</code>
                    <Badge intent={role.isCore ? 'none' : 'informational'}>
                      {role.isCore ? 'WordPress標準' : 'カスタムロール'}
                    </Badge>
                    {role.isProtected && <Badge intent="medium">保護中（閲覧専用）</Badge>}
                  </Stack>
                  <Text variant="body-sm">{role.desc || '説明は設定されていません'}</Text>
                </Stack>

                <Stack direction="row" gap="xs" wrap="wrap">
                  <Button variant="outline" tone="neutral" size="compact" onClick={() => onCloneRole(role.slug)}>
                    <Button.Icon icon={copy} />
                    複製
                  </Button>
                  {!role.isProtected && (
                    <Button variant="outline" tone="neutral" size="compact" onClick={() => onEditRole(role.slug)}>
                      <Button.Icon icon={pencil} />
                      情報編集
                    </Button>
                  )}
                  {WP_DEFAULT_ROLE_CAPS[role.slug] && !role.isProtected && (
                    <Button variant="outline" tone="neutral" size="compact" onClick={() => onResetRoleDefault(role.slug)}>
                      <Button.Icon icon={reset} />
                      WP初期値に戻す
                    </Button>
                  )}
                  {!role.isCore && (
                    <Button variant="outline" tone="neutral" size="compact" onClick={() => onDeleteRole(role.slug)}>
                      <Button.Icon icon={trash} />
                      削除
                    </Button>
                  )}
                </Stack>
              </Stack>

              <div className="rolecake-metrics-grid">
                <Stack direction="column" gap="xs">
                  <Text variant="body-sm">付与済み権限</Text>
                  <Text variant="heading-md">{`${grantedCount} / ${allRows.length} (${coveragePct}%)`}</Text>
                </Stack>
                <Stack direction="column" gap="xs">
                  <Text variant="body-sm">高リスク権限</Text>
                  <Stack direction="row" align="center" gap="xs">
                    <Text variant="heading-md">{`${highRiskCount}件`}</Text>
                    {highRiskCount > 0 && !role.isProtected && <Badge intent="high">要確認</Badge>}
                  </Stack>
                </Stack>
                <Stack direction="column" gap="xs">
                  <Text variant="body-sm">所属ユーザー</Text>
                  <div>
                    <Button variant="minimal" size="compact" onClick={() => onJumpToUsers(role.slug)}>
                      {`${userCount}名を表示`}
                    </Button>
                  </div>
                </Stack>
                <Stack direction="column" gap="xs">
                  <Text variant="body-sm">未保存の差分</Text>
                  <Stack direction="row" gap="xs" align="center">
                    {roleDiff.added.length + roleDiff.removed.length === 0 ? (
                      <Text variant="body-md">変更なし</Text>
                    ) : (
                      <>
                        {roleDiff.added.length > 0 && <Badge intent="stable">{`+${roleDiff.added.length}`}</Badge>}
                        {roleDiff.removed.length > 0 && <Badge intent="high">{`-${roleDiff.removed.length}`}</Badge>}
                      </>
                    )}
                  </Stack>
                </Stack>
              </div>
            </Stack>
          </Card.Content>
        </Card.Root>

        {role.isProtected && (
          <Notice.Root intent="info">
            <Notice.Title>管理者ロール保護が有効です</Notice.Title>
            <Notice.Description>
              誤操作による管理画面ロックアウトを防ぐため、`administrator` の直接変更をロックしています。権限構成のベースにしたい場合は「複製」からカスタムロールを作成してください。
            </Notice.Description>
          </Notice.Root>
        )}

        {/* Capabilities DataViews */}
        <Card.Root className="rolecake-dataviews-card">
          <Card.Header>
            <Stack direction="row" justify="space-between" align="center" wrap="wrap" gap="sm" style={{ width: '100%' }}>
              <Card.Title>権限一覧 (DataViews)</Card.Title>
              <Stack direction="row" align="center" gap="md">
                <ToggleControl
                  __nextHasNoMarginBottom
                  label="非推奨権限を表示"
                  checked={showDeprecated}
                  onChange={setShowDeprecated}
                />
                <Button variant="outline" tone="neutral" size="compact" onClick={onAddCustomCap}>
                  <Button.Icon icon={plus} />
                  カスタム権限を追加
                </Button>
              </Stack>
            </Stack>
          </Card.Header>
          <div className="rolecake-dataviews-body">
            <DataViews
              data={processedData}
              fields={fields}
              view={view}
              onChangeView={setView}
              actions={actions}
              paginationInfo={paginationInfo}
              defaultLayouts={{
                table: {},
                list: {},
              }}
              selection={selection}
              onChangeSelection={setSelection}
              getItemId={(item) => item.id}
              searchLabel="権限名・スラッグで検索"
            />
          </div>
        </Card.Root>
      </Stack>
    </div>
  );
}
