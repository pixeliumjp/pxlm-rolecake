import { NavigableRegion } from '@wordpress/admin-ui';
import {
  Badge,
  Button,
  Drawer,
  Icon,
  Meter,
  Stack,
  Text,
} from '@wordpress/ui';
import {
  chevronRightSmall,
  code,
  key,
  lock,
  people,
  plus,
  table,
} from '@wordpress/icons';
import { rolecakeIcon } from './RolecakeIcon';
import type { RoleDef } from '../data/wpCatalog';

export type NavSectionId = 'roles' | 'compare' | 'users' | 'export';

interface AdminSidebarProps {
  activeSection: NavSectionId;
  onSelectSection: (section: NavSectionId) => void;
  roles: RoleDef[];
  totalCapabilities: number;
  selectedRoleSlug: string;
  onSelectRole: (slug: string) => void;
  getStagedSet: (roleSlug: string) => Set<string>;
  getRoleDiff: (roleSlug: string) => { added: string[]; removed: string[] };
  getUsersCountForRole: (roleSlug: string) => number;
  pendingCount: number;
  onCreateRole: () => void;
  desktopOpen: boolean;
  mobileOpen: boolean;
  onMobileOpenChange: (open: boolean) => void;
}

const NAV_ITEMS: { id: NavSectionId; label: string; icon: typeof key }[] = [
  { id: 'roles', label: 'ロールと権限', icon: key },
  { id: 'compare', label: 'ロール比較', icon: table },
  { id: 'users', label: 'ユーザー権限', icon: people },
  { id: 'export', label: '履歴・出力', icon: code },
];

function SidebarContent({
  activeSection,
  onSelectSection,
  roles,
  totalCapabilities,
  selectedRoleSlug,
  onSelectRole,
  getStagedSet,
  getRoleDiff,
  getUsersCountForRole,
  pendingCount,
  onCreateRole,
  onAfterNavigate,
}: Omit<AdminSidebarProps, 'desktopOpen' | 'mobileOpen' | 'onMobileOpenChange'> & {
  onAfterNavigate?: () => void;
}) {
  return (
    <div className="rolecake-sidebar-inner">
      {/* Brand Header */}
      <div className="rolecake-sidebar-brand">
        <Stack direction="row" align="center" justify="space-between" gap="sm" style={{ width: '100%' }}>
          <Stack direction="row" align="center" gap="sm">
            <span className="rolecake-sidebar-logo">
              <Icon icon={rolecakeIcon} size={22} />
            </span>
            <Stack direction="column" gap="xs">
              <Text variant="heading-md">Rolecake</Text>
              <Text variant="body-sm">WordPress Role Editor</Text>
            </Stack>
          </Stack>
          {pendingCount > 0 && <Badge intent="medium">{`未保存 ${pendingCount}`}</Badge>}
        </Stack>
      </div>

      {/* Primary Site Editor-style Navigation */}
      <nav aria-label="メインメニュー" className="rolecake-sidebar-section">
        <div className="rolecake-sidebar-section-label">
          <Text variant="body-sm">メニュー</Text>
        </div>
        <Stack direction="column" gap="xs">
          {NAV_ITEMS.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                className={`rolecake-nav-item ${active ? 'is-active' : ''}`}
                onClick={() => {
                  onSelectSection(item.id);
                  onAfterNavigate?.();
                }}
              >
                <span className="rolecake-nav-item-main">
                  <Icon icon={item.icon} size={18} />
                  <Text variant="body-md">{item.label}</Text>
                </span>
                <Icon icon={chevronRightSmall} size={18} />
              </button>
            );
          })}
        </Stack>
      </nav>

      {/* Roles Quick Drill-down List */}
      <section aria-label="ロール一覧" className="rolecake-sidebar-section rolecake-sidebar-roles">
        <Stack
          direction="row"
          justify="space-between"
          align="center"
          className="rolecake-sidebar-section-label"
        >
          <Text variant="body-sm">{`ロール (${roles.length})`}</Text>
          <Button
            variant="minimal"
            tone="neutral"
            size="small"
            onClick={() => {
              onCreateRole();
              onAfterNavigate?.();
            }}
          >
            <Button.Icon icon={plus} />
            新規
          </Button>
        </Stack>

        <Stack direction="column" gap="xs">
          {roles.map((r) => {
            const isSelected = activeSection === 'roles' && r.slug === selectedRoleSlug;
            const staged = getStagedSet(r.slug);
            const diff = getRoleDiff(r.slug);
            const diffCount = diff.added.length + diff.removed.length;
            const pct = Math.round((staged.size / Math.max(1, totalCapabilities)) * 100);
            return (
              <button
                key={r.slug}
                type="button"
                className={`rolecake-sidebar-role-btn ${isSelected ? 'is-active' : ''}`}
                onClick={() => {
                  onSelectRole(r.slug);
                  onSelectSection('roles');
                  onAfterNavigate?.();
                }}
              >
                <Stack direction="column" gap="xs" style={{ width: '100%' }}>
                  <Stack direction="row" justify="space-between" align="center" gap="xs">
                    <Stack direction="row" align="center" gap="xs">
                      <Text variant="body-md">{r.name}</Text>
                      {r.isProtected && <Icon icon={lock} size={13} />}
                      {!r.isCore && <Badge intent="informational">独自</Badge>}
                    </Stack>
                    {diffCount > 0 ? (
                      <Badge intent="medium">{`+${diff.added.length}/-${diff.removed.length}`}</Badge>
                    ) : (
                      <Text variant="body-sm">{`${staged.size}権限`}</Text>
                    )}
                  </Stack>
                  <Stack direction="row" justify="space-between" align="center" gap="xs">
                    <code className="rolecake-sidebar-slug">{r.slug}</code>
                    <Text variant="body-sm">{`${getUsersCountForRole(r.slug)}名`}</Text>
                  </Stack>
                  <Meter.Root value={pct} min={0} max={100}>
                    <Meter.Track>
                      <Meter.Indicator tone={isSelected ? 'brand' : 'neutral'} />
                    </Meter.Track>
                  </Meter.Root>
                </Stack>
              </button>
            );
          })}
        </Stack>
      </section>
    </div>
  );
}

export function AdminSidebar(props: AdminSidebarProps) {
  const { desktopOpen, mobileOpen, onMobileOpenChange, ...contentProps } = props;

  return (
    <>
      {/* Desktop Site Editor Left Sidebar */}
      {desktopOpen && (
        <NavigableRegion
          as="aside"
          ariaLabel="Rolecake サイドバーナビゲーション"
          className="rolecake-site-sidebar"
        >
          <SidebarContent {...contentProps} />
        </NavigableRegion>
      )}

      {/* Mobile / Narrow Viewport Left Slide Drawer (@wordpress/ui Drawer) */}
      <Drawer.Root
        open={mobileOpen}
        onOpenChange={onMobileOpenChange}
        swipeDirection="left"
      >
        <Drawer.Popup className="rolecake-mobile-drawer-popup">
          <Drawer.Header>
            <Stack direction="row" justify="space-between" align="center" style={{ width: '100%' }}>
              <Drawer.Title>ナビゲーション</Drawer.Title>
              <Drawer.CloseIconButton />
            </Stack>
          </Drawer.Header>
          <Drawer.Content>
            <SidebarContent
              {...contentProps}
              onAfterNavigate={() => onMobileOpenChange(false)}
            />
          </Drawer.Content>
        </Drawer.Popup>
      </Drawer.Root>
    </>
  );
}
