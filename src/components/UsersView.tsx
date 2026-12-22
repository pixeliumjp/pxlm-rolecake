import { useMemo, useState } from 'react';
import {
  DataViews,
  filterSortAndPaginate,
  type Action,
  type Field,
  type View,
} from '@wordpress/dataviews';
import { CheckboxControl, SearchControl, SelectControl } from '@wordpress/components';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Drawer,
  Stack,
  Text,
} from '@wordpress/ui';
import { pencil } from '@wordpress/icons';
import type { CapabilityDef, RoleDef, UserRecord } from '../data/wpCatalog';

interface EffectiveCapInfo {
  granted: boolean;
  sources: string[];
  overridden?: 'grant' | 'deny';
}

interface UsersViewProps {
  users: UserRecord[];
  roles: RoleDef[];
  capabilities: CapabilityDef[];
  initialRoleFilter: string | null;
  getStagedSet: (roleSlug: string) => Set<string>;
  onSaveUser: (updated: UserRecord) => void;
}

export function UsersView({
  users,
  roles,
  capabilities,
  initialRoleFilter,
  getStagedSet,
  onSaveUser,
}: UsersViewProps) {
  const [editingUser, setEditingUser] = useState<UserRecord | null>(null);
  const [capSearch, setCapSearch] = useState('');

  const [view, setView] = useState<View>(() => ({
    type: 'table',
    search: '',
    page: 1,
    perPage: 10,
    sort: { field: 'name', direction: 'asc' },
    filters: initialRoleFilter
      ? [{ field: 'primaryRole', operator: 'isAny', value: [initialRoleFilter] }]
      : [],
    titleField: 'name',
    descriptionField: 'email',
    fields: ['primaryRole', 'extraRoles', 'overrides', 'effectiveCount', 'lastActive'],
    layout: { density: 'balanced' },
  }));

  const getRoleName = (slug: string) => roles.find((r) => r.slug === slug)?.name ?? slug;

  const computeEffectiveCaps = (user: UserRecord): Map<string, EffectiveCapInfo> => {
    const map = new Map<string, EffectiveCapInfo>();
    const primary = roles.find((r) => r.slug === user.primaryRole);
    if (primary) {
      getStagedSet(primary.slug).forEach((cap) => {
        map.set(cap, { granted: true, sources: [`主ロール: ${primary.name}`] });
      });
    }
    user.extraRoles.forEach((slug) => {
      const r = roles.find((item) => item.slug === slug);
      if (!r) return;
      getStagedSet(r.slug).forEach((cap) => {
        const existing = map.get(cap);
        if (existing) existing.sources.push(`追加ロール: ${r.name}`);
        else map.set(cap, { granted: true, sources: [`追加ロール: ${r.name}`] });
      });
    });
    user.grantCaps.forEach((cap) => {
      const existing = map.get(cap);
      if (existing) {
        existing.sources.push('個別許可');
        existing.overridden = 'grant';
      } else {
        map.set(cap, { granted: true, sources: ['個別許可'], overridden: 'grant' });
      }
    });
    user.denyCaps.forEach((cap) => {
      const existing = map.get(cap);
      map.set(cap, {
        granted: false,
        sources: existing ? [...existing.sources, '個別拒否で上書き'] : ['個別拒否'],
        overridden: 'deny',
      });
    });
    return map;
  };

  const fields: Field<UserRecord>[] = useMemo(
    () => [
      {
        id: 'name',
        label: 'ユーザー',
        enableGlobalSearch: true,
        enableSorting: true,
        getValue: ({ item }) => item.name,
        render: ({ item }) => (
          <Stack direction="row" align="center" gap="sm">
            <Avatar name={item.name} />
            <Stack direction="column" gap="xs">
              <Text variant="heading-sm">{item.name}</Text>
              <code className="rolecake-code-slug">{`@${item.username}`}</code>
            </Stack>
          </Stack>
        ),
      },
      {
        id: 'email',
        label: 'メールアドレス',
        enableGlobalSearch: true,
        getValue: ({ item }) => item.email,
      },
      {
        id: 'primaryRole',
        label: '主ロール',
        enableSorting: true,
        elements: roles.map((r) => ({ value: r.slug, label: r.name })),
        filterBy: { operators: ['isAny'], isPrimary: true },
        getValue: ({ item }) => item.primaryRole,
        render: ({ item }) => (
          <Badge className="rolecake-nowrap-badge" intent="informational">
            {getRoleName(item.primaryRole)}
          </Badge>
        ),
      },
      {
        id: 'extraRoles',
        label: '追加ロール',
        enableSorting: false,
        getValue: ({ item }) => item.extraRoles.join(','),
        render: ({ item }) =>
          item.extraRoles.length === 0 ? (
            <Text variant="body-sm">—</Text>
          ) : (
            <Stack direction="row" gap="xs" wrap="wrap">
              {item.extraRoles.map((slug) => (
                <Badge key={slug} className="rolecake-nowrap-badge" intent="none">{`+ ${getRoleName(slug)}`}</Badge>
              ))}
            </Stack>
          ),
      },
      {
        id: 'overrides',
        label: '個別上書き',
        enableSorting: false,
        getValue: ({ item }) => item.grantCaps.length + item.denyCaps.length,
        render: ({ item }) =>
          item.grantCaps.length + item.denyCaps.length === 0 ? (
            <Text variant="body-sm">なし</Text>
          ) : (
            <Stack direction="row" gap="xs" wrap="wrap">
              {item.grantCaps.length > 0 && (
                <Badge className="rolecake-nowrap-badge" intent="stable">{`許可 +${item.grantCaps.length}`}</Badge>
              )}
              {item.denyCaps.length > 0 && (
                <Badge className="rolecake-nowrap-badge" intent="high">{`拒否 -${item.denyCaps.length}`}</Badge>
              )}
            </Stack>
          ),
      },
      {
        id: 'effectiveCount',
        label: '実効権限数',
        enableSorting: true,
        getValue: ({ item }) =>
          [...computeEffectiveCaps(item).values()].filter((v) => v.granted).length,
        render: ({ item }) => {
          const count = [...computeEffectiveCaps(item).values()].filter((v) => v.granted).length;
          return <Text variant="body-md">{`${count}件`}</Text>;
        },
      },
      {
        id: 'lastActive',
        label: '最終活動',
        enableSorting: false,
        getValue: ({ item }) => item.lastActive,
      },
    ],
    [roles, getStagedSet]
  );

  const actions: Action<UserRecord>[] = useMemo(
    () => [
      {
        id: 'edit-user-perms',
        label: '権限を編集',
        icon: pencil,
        isPrimary: true,
        callback: (items) => {
          if (items[0]) {
            setEditingUser({
              ...items[0],
              extraRoles: [...items[0].extraRoles],
              grantCaps: [...items[0].grantCaps],
              denyCaps: [...items[0].denyCaps],
            });
            setCapSearch('');
          }
        },
      },
    ],
    []
  );

  const { data: processedUsers, paginationInfo } = useMemo(
    () => filterSortAndPaginate(users, view, fields),
    [users, view, fields]
  );

  const effectiveMapForDraft = useMemo(
    () => (editingUser ? computeEffectiveCaps(editingUser) : new Map<string, EffectiveCapInfo>()),
    [editingUser, roles, getStagedSet]
  );

  const filteredDrawerCaps = useMemo(() => {
    const q = capSearch.trim().toLowerCase();
    return capabilities.filter(
      (c) => !c.deprecated && (!q || `${c.slug} ${c.label}`.toLowerCase().includes(q))
    );
  }, [capabilities, capSearch]);

  const setCapOverrideMode = (capSlug: string, mode: 'inherit' | 'grant' | 'deny') => {
    setEditingUser((prev) => {
      if (!prev) return null;
      const grantCaps = prev.grantCaps.filter((c) => c !== capSlug);
      const denyCaps = prev.denyCaps.filter((c) => c !== capSlug);
      if (mode === 'grant') grantCaps.push(capSlug);
      if (mode === 'deny') denyCaps.push(capSlug);
      return { ...prev, grantCaps, denyCaps };
    });
  };

  return (
    <>
      <Card.Root className="rolecake-dataviews-card">
        <Card.Header>
          <Stack direction="column" gap="xs">
            <Card.Title>ユーザー別ロール＆個別オーバーライド (DataViews)</Card.Title>
            <Text variant="body-sm">
              複数ロールの兼任（Secondary Roles）および個別許可・個別拒否を設定し、最終的な実効権限を検証できます。
            </Text>
          </Stack>
        </Card.Header>
        <div className="rolecake-dataviews-body">
          <DataViews
            data={processedUsers}
            fields={fields}
            view={view}
            onChangeView={setView}
            actions={actions}
            paginationInfo={paginationInfo}
            defaultLayouts={{ table: {}, grid: {} }}
            getItemId={(item) => item.id}
            searchLabel="ユーザー名・メールで検索"
          />
        </div>
      </Card.Root>

      {/* Real @wordpress/ui Drawer for User Effective Permissions */}
      <Drawer.Root
        open={Boolean(editingUser)}
        onOpenChange={(open) => {
          if (!open) setEditingUser(null);
        }}
        swipeDirection="right"
      >
        <Drawer.Popup style={{ width: 'min(560px, 95vw)' }}>
          {editingUser && (
            <>
              <Drawer.Header>
                <Stack direction="row" justify="space-between" align="center" style={{ width: '100%' }}>
                  <Stack direction="column" gap="xs">
                    <Drawer.Title>{`${editingUser.name} の権限設定`}</Drawer.Title>
                    <Drawer.Description>
                      {`@${editingUser.username} · 実効権限 ${[...effectiveMapForDraft.values()].filter((v) => v.granted).length}件`}
                    </Drawer.Description>
                  </Stack>
                  <Drawer.CloseIconButton />
                </Stack>
              </Drawer.Header>

              <Drawer.Content>
                <Stack direction="column" gap="lg">
                  <SelectControl
                    __next40pxDefaultSize
                    __nextHasNoMarginBottom
                    label="主ロール (Primary Role)"
                    value={editingUser.primaryRole}
                    options={roles.map((r) => ({ value: r.slug, label: `${r.name} (${r.slug})` }))}
                    onChange={(val) =>
                      setEditingUser((prev) =>
                        prev
                          ? {
                              ...prev,
                              primaryRole: val,
                              extraRoles: prev.extraRoles.filter((e) => e !== val),
                            }
                          : null
                      )
                    }
                  />

                  <Stack direction="column" gap="xs">
                    <Text variant="heading-sm">追加ロール (Secondary Roles)</Text>
                    <Stack direction="row" gap="md" wrap="wrap">
                      {roles
                        .filter((r) => r.slug !== editingUser.primaryRole)
                        .map((r) => (
                          <CheckboxControl
                            key={r.slug}
                            __nextHasNoMarginBottom
                            label={r.name}
                            checked={editingUser.extraRoles.includes(r.slug)}
                            onChange={(checked) =>
                              setEditingUser((prev) => {
                                if (!prev) return null;
                                const next = checked
                                  ? [...prev.extraRoles, r.slug]
                                  : prev.extraRoles.filter((s) => s !== r.slug);
                                return { ...prev, extraRoles: next };
                              })
                            }
                          />
                        ))}
                    </Stack>
                  </Stack>

                  <Stack direction="column" gap="sm">
                    <Text variant="heading-sm">個別権限オーバーライド＆実効権限インスペクター</Text>
                    <SearchControl
                      __nextHasNoMarginBottom
                      label="権限を検索"
                      placeholder="edit_posts, unfiltered_html..."
                      value={capSearch}
                      onChange={setCapSearch}
                    />
                    <div className="rolecake-cap-override-list">
                      {filteredDrawerCaps.map((cap) => {
                        const eff = effectiveMapForDraft.get(cap.slug);
                        const mode = editingUser.grantCaps.includes(cap.slug)
                          ? 'grant'
                          : editingUser.denyCaps.includes(cap.slug)
                            ? 'deny'
                            : 'inherit';
                        const isEffective = Boolean(eff?.granted);
                        return (
                          <div key={cap.slug} className="rolecake-cap-override-row">
                            <Stack direction="row" justify="space-between" align="center" gap="sm" wrap="wrap">
                              <Stack direction="column" gap="xs" style={{ flex: '1 1 200px', minWidth: 0 }}>
                                <Stack direction="row" align="center" gap="xs" wrap="wrap">
                                  <Badge intent={isEffective ? 'stable' : 'none'}>
                                    {isEffective ? '有効' : '無効'}
                                  </Badge>
                                  <Text variant="body-sm">{cap.label}</Text>
                                  <code className="rolecake-code-slug">{cap.slug}</code>
                                </Stack>
                                <Text variant="body-sm">
                                  {eff ? eff.sources.join(' / ') : '未付与'}
                                </Text>
                              </Stack>

                              <Stack direction="row" gap="xs">
                                <Button
                                  size="small"
                                  variant={mode === 'inherit' ? 'solid' : 'outline'}
                                  tone="neutral"
                                  onClick={() => setCapOverrideMode(cap.slug, 'inherit')}
                                >
                                  継承
                                </Button>
                                <Button
                                  size="small"
                                  variant={mode === 'grant' ? 'solid' : 'outline'}
                                  tone={mode === 'grant' ? 'brand' : 'neutral'}
                                  onClick={() => setCapOverrideMode(cap.slug, 'grant')}
                                >
                                  許可
                                </Button>
                                <Button
                                  size="small"
                                  variant={mode === 'deny' ? 'solid' : 'outline'}
                                  tone="neutral"
                                  onClick={() => setCapOverrideMode(cap.slug, 'deny')}
                                >
                                  拒否
                                </Button>
                              </Stack>
                            </Stack>
                          </div>
                        );
                      })}
                    </div>
                  </Stack>
                </Stack>
              </Drawer.Content>

              <Drawer.Footer>
                <Stack direction="row" justify="flex-end" gap="sm" style={{ width: '100%' }}>
                  <Button variant="outline" tone="neutral" onClick={() => setEditingUser(null)}>
                    キャンセル
                  </Button>
                  <Button
                    variant="solid"
                    tone="brand"
                    onClick={() => {
                      onSaveUser(editingUser);
                      setEditingUser(null);
                    }}
                  >
                    ユーザー権限を保存
                  </Button>
                </Stack>
              </Drawer.Footer>
            </>
          )}
        </Drawer.Popup>
      </Drawer.Root>
    </>
  );
}
