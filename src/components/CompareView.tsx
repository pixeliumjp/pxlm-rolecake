import { useMemo, useState } from 'react';
import { SearchControl, SelectControl, ToggleControl } from '@wordpress/components';
import { Badge, Button, Card, EmptyState, Icon, Stack, Text } from '@wordpress/ui';
import { check, lock, table } from '@wordpress/icons';
import {
  CAPABILITY_GROUPS,
  GROUP_LABEL_MAP,
  type CapabilityDef,
  type CapabilityGroupId,
  type RoleDef,
} from '../data/wpCatalog';

interface CompareViewProps {
  roles: RoleDef[];
  capabilities: CapabilityDef[];
  getStagedSet: (roleSlug: string) => Set<string>;
  onToggleCap: (roleSlug: string, capSlug: string) => void;
}

export function CompareView({
  roles,
  capabilities,
  getStagedSet,
  onToggleCap,
}: CompareViewProps) {
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>(() =>
    roles.slice(0, 4).map((r) => r.slug)
  );
  const [diffOnly, setDiffOnly] = useState(false);
  const [category, setCategory] = useState<'all' | CapabilityGroupId>('all');
  const [search, setSearch] = useState('');

  const activeRoles = useMemo(
    () => selectedSlugs.map((s) => roles.find((r) => r.slug === s)).filter(Boolean) as RoleDef[],
    [selectedSlugs, roles]
  );

  const filteredCaps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return capabilities.filter((cap) => {
      if (cap.deprecated) return false;
      if (category !== 'all' && cap.group !== category) return false;
      if (q && !`${cap.slug} ${cap.label} ${cap.desc}`.toLowerCase().includes(q)) {
        return false;
      }
      if (diffOnly && activeRoles.length >= 2) {
        const states = activeRoles.map((r) => getStagedSet(r.slug).has(cap.slug));
        if (states.every((s) => s === states[0])) return false;
      }
      return true;
    });
  }, [capabilities, category, search, diffOnly, activeRoles, getStagedSet]);

  const toggleRoleSelection = (slug: string) => {
    setSelectedSlugs((prev) => {
      if (prev.includes(slug)) {
        if (prev.length <= 1) return prev;
        return prev.filter((s) => s !== slug);
      }
      return [...prev, slug];
    });
  };

  return (
    <Stack direction="column" gap="lg">
      <Card.Root>
        <Card.Content>
          <Stack direction="column" gap="md">
            <Stack direction="row" justify="space-between" align="center" wrap="wrap" gap="md">
              <Stack direction="column" gap="xs">
                <Text variant="heading-md">ロール比較マトリクス</Text>
                <Text variant="body-sm">
                  複数ロール間の権限差を横並びで比較し、セルをクリックして直接ON/OFFできます。
                </Text>
              </Stack>
              <ToggleControl
                __nextHasNoMarginBottom
                label="差分がある権限のみ表示"
                checked={diffOnly}
                onChange={setDiffOnly}
              />
            </Stack>

            <Stack direction="row" align="center" gap="xs" wrap="wrap">
              <Text variant="body-sm">比較するロール:</Text>
              {roles.map((r) => {
                const selected = selectedSlugs.includes(r.slug);
                return (
                  <Button
                    key={r.slug}
                    variant={selected ? 'solid' : 'outline'}
                    tone={selected ? 'brand' : 'neutral'}
                    size="compact"
                    onClick={() => toggleRoleSelection(r.slug)}
                  >
                    {selected && <Button.Icon icon={check} />}
                    {r.name}
                  </Button>
                );
              })}
            </Stack>

            <Stack direction="row" gap="md" wrap="wrap" align="flex-end">
              <div style={{ flex: '1 1 240px' }}>
                <SearchControl
                  __nextHasNoMarginBottom
                  label="権限を検索"
                  placeholder="edit_posts, 削除, SEO など..."
                  value={search}
                  onChange={setSearch}
                />
              </div>
              <div style={{ minWidth: 200 }}>
                <SelectControl
                  __next40pxDefaultSize
                  __nextHasNoMarginBottom
                  label="カテゴリ"
                  value={category}
                  options={[
                    { value: 'all', label: 'すべてのカテゴリ' },
                    ...CAPABILITY_GROUPS.map((g) => ({ value: g.id, label: g.label })),
                  ]}
                  onChange={setCategory}
                />
              </div>
            </Stack>
          </Stack>
        </Card.Content>
      </Card.Root>

      <Card.Root className="rolecake-dataviews-card">
        <div style={{ padding: '12px 0' }}>
          {filteredCaps.length === 0 ? (
            <EmptyState.Root>
              <EmptyState.Visual>
                <EmptyState.Icon icon={table} />
              </EmptyState.Visual>
              <EmptyState.Title>一致する権限がありません</EmptyState.Title>
              <EmptyState.Description>
                選択したロール間で権限がすべて一致しているか、検索条件に該当しません。
              </EmptyState.Description>
            </EmptyState.Root>
          ) : (
            <div className="rolecake-compare-table-wrap">
              <table className="rolecake-compare-table">
                <thead>
                  <tr>
                    <th style={{ minWidth: 240 }}>{`権限 (${filteredCaps.length}件)`}</th>
                    {activeRoles.map((r) => (
                      <th key={r.slug} className="rolecake-compare-cell-center" style={{ minWidth: 120 }}>
                        <Stack direction="column" align="center" gap="xs">
                          <Stack direction="row" align="center" gap="xs">
                            <Text variant="heading-sm">{r.name}</Text>
                            {r.isProtected && <Icon icon={lock} size={13} />}
                          </Stack>
                          <code className="rolecake-code-slug">{r.slug}</code>
                        </Stack>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredCaps.map((cap) => (
                    <tr key={cap.slug}>
                      <td>
                        <Stack direction="column" gap="xs">
                          <Stack direction="row" align="center" gap="xs" wrap="wrap">
                            <Text variant="body-md">{cap.label}</Text>
                            {cap.risk === 'high' && <Badge intent="high">高リスク</Badge>}
                          </Stack>
                          <Stack direction="row" align="center" gap="xs" wrap="wrap">
                            <code className="rolecake-code-slug">{cap.slug}</code>
                            <Text variant="body-sm">{GROUP_LABEL_MAP[cap.group]}</Text>
                          </Stack>
                        </Stack>
                      </td>
                      {activeRoles.map((r) => {
                        const isGranted = getStagedSet(r.slug).has(cap.slug);
                        const wasGranted = r.caps.includes(cap.slug);
                        const diffClass =
                          isGranted !== wasGranted
                            ? isGranted
                              ? 'rolecake-compare-cell-added'
                              : 'rolecake-compare-cell-removed'
                            : '';
                        return (
                          <td key={r.slug} className={`rolecake-compare-cell-center ${diffClass}`}>
                            <Button
                              variant={isGranted ? 'solid' : 'outline'}
                              tone={isGranted ? 'brand' : 'neutral'}
                              size="compact"
                              disabled={r.isProtected}
                              onClick={() => onToggleCap(r.slug, cap.slug)}
                              aria-label={`${r.name} の ${cap.slug} を${isGranted ? '解除' : '許可'}`}
                            >
                              {isGranted ? <Button.Icon icon={check} /> : '—'}
                            </Button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Card.Root>
    </Stack>
  );
}
