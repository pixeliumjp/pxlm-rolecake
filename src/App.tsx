import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ADMIN_CONTENT_BACKGROUND,
  getAdminThemeColors,
  Page,
} from '@wordpress/admin-ui';
import { ThemeProvider } from '@wordpress/theme';
import { SlotFillProvider, SnackbarList } from '@wordpress/components';
import {
  Badge,
  Button,
  IconButton,
  Notice,
  Stack,
  useEnableWpCompatOverlaySlot,
} from '@wordpress/ui';
import { drawerLeft, plus } from '@wordpress/icons';
import {
  createInitialState,
  WP_DEFAULT_ROLE_CAPS,
  type AuditEntry,
  type CapabilityDef,
  type RolecakeState,
  type RoleDef,
  type UserRecord,
} from './data/wpCatalog';
import { AdminSidebar, type NavSectionId } from './components/AdminSidebar';
import { CapabilitiesView } from './components/CapabilitiesView';
import { CompareView } from './components/CompareView';
import { UsersView } from './components/UsersView';
import { AuditExportView } from './components/AuditExportView';
import {
  AddCustomCapDialog,
  CreateRoleDialog,
  DeleteRoleDialog,
  DiffReviewDialog,
  EditRoleDialog,
  ImportJsonDialog,
  type RoleDiffItem,
} from './components/Modals';

const STORAGE_KEY = 'rolecake_wp_state_v1';
const MOBILE_BREAKPOINT = 960;

interface ToastNotice {
  id: string;
  content: string;
}

function loadState(): RolecakeState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as RolecakeState;
      if (parsed && Array.isArray(parsed.roles) && Array.isArray(parsed.capabilities)) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage access errors in sandboxed iframes
  }
  return createInitialState();
}

function buildStagedMap(roles: RoleDef[]): Record<string, Set<string>> {
  const map: Record<string, Set<string>> = {};
  roles.forEach((r) => {
    map[r.slug] = new Set(r.caps);
  });
  return map;
}

function useIsMobileViewport(): boolean {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < MOBILE_BREAKPOINT : false
  );

  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`);
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  return isMobile;
}

function RolecakeWorkspace({ primaryColor }: { primaryColor: string }) {
  useEnableWpCompatOverlaySlot();

  const isMobile = useIsMobileViewport();
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const [state, setState] = useState<RolecakeState>(() => loadState());
  const [stagedCaps, setStagedCaps] = useState<Record<string, Set<string>>>(() =>
    buildStagedMap(loadState().roles)
  );
  const [activeSection, setActiveSection] = useState<NavSectionId>('roles');
  const [selectedRoleSlug, setSelectedRoleSlug] = useState<string>('editor');
  const [usersRoleFilter, setUsersRoleFilter] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  // Modal states
  const [createDialog, setCreateDialog] = useState<{ open: boolean; cloneFrom: string }>({
    open: false,
    cloneFrom: '',
  });
  const [editRoleTarget, setEditRoleTarget] = useState<RoleDef | null>(null);
  const [deleteRoleTarget, setDeleteRoleTarget] = useState<RoleDef | null>(null);
  const [addCapOpen, setAddCapOpen] = useState(false);
  const [diffOpen, setDiffOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore sandbox storage errors
    }
  }, [state]);

  const notify = useCallback((content: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, content }]);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const getStagedSet = useCallback(
    (roleSlug: string): Set<string> => {
      if (stagedCaps[roleSlug]) return stagedCaps[roleSlug];
      const found = state.roles.find((r) => r.slug === roleSlug);
      return new Set(found ? found.caps : []);
    },
    [stagedCaps, state.roles]
  );

  const getRoleDiff = useCallback(
    (roleSlug: string) => {
      const role = state.roles.find((r) => r.slug === roleSlug);
      if (!role) return { added: [] as string[], removed: [] as string[] };
      const orig = new Set(role.caps);
      const curr = getStagedSet(roleSlug);
      return {
        added: [...curr].filter((c) => !orig.has(c)),
        removed: [...orig].filter((c) => !curr.has(c)),
      };
    },
    [state.roles, getStagedSet]
  );

  const pendingSummary = useMemo(() => {
    const diffs: RoleDiffItem[] = [];
    let totalAdded = 0;
    let totalRemoved = 0;
    state.roles.forEach((role) => {
      const d = getRoleDiff(role.slug);
      if (d.added.length > 0 || d.removed.length > 0) {
        diffs.push({ role, added: d.added, removed: d.removed });
        totalAdded += d.added.length;
        totalRemoved += d.removed.length;
      }
    });
    return { diffs, totalAdded, totalRemoved, totalChanges: totalAdded + totalRemoved };
  }, [state.roles, getRoleDiff]);

  const getUsersCountForRole = useCallback(
    (roleSlug: string) =>
      state.users.filter((u) => u.primaryRole === roleSlug || u.extraRoles.includes(roleSlug))
        .length,
    [state.users]
  );

  const handleToggleCap = useCallback(
    (roleSlug: string, capSlug: string) => {
      const role = state.roles.find((r) => r.slug === roleSlug);
      if (!role || role.isProtected) {
        notify('管理者ロールは安全保護のため直接変更できません');
        return;
      }
      setStagedCaps((prev) => {
        const nextSet = new Set(prev[roleSlug] ?? role.caps);
        if (nextSet.has(capSlug)) nextSet.delete(capSlug);
        else nextSet.add(capSlug);
        return { ...prev, [roleSlug]: nextSet };
      });
    },
    [state.roles, notify]
  );

  const handleBulkSetCaps = useCallback(
    (roleSlug: string, capSlugs: string[], grant: boolean) => {
      const role = state.roles.find((r) => r.slug === roleSlug);
      if (!role || role.isProtected) return;
      setStagedCaps((prev) => {
        const nextSet = new Set(prev[roleSlug] ?? role.caps);
        capSlugs.forEach((slug) => {
          if (grant) nextSet.add(slug);
          else nextSet.delete(slug);
        });
        return { ...prev, [roleSlug]: nextSet };
      });
      notify(`${capSlugs.length}件の権限を${grant ? '許可' : '解除'}としてステージングしました`);
    },
    [state.roles, notify]
  );

  const handleCommitChanges = useCallback(
    (note: string) => {
      if (pendingSummary.totalChanges === 0) return;
      const newLogs: AuditEntry[] = [];
      const nextRoles = state.roles.map((role) => {
        const match = pendingSummary.diffs.find((d) => d.role.slug === role.slug);
        if (!match) return role;
        newLogs.push({
          id: `log-${Date.now()}-${role.slug}`,
          timestamp: new Date().toISOString(),
          actor: '佐藤 健太 (administrator)',
          action: 'ロール権限を更新',
          target: `${role.name} (${role.slug})`,
          roleSlug: role.slug,
          snapshotBefore: [...role.caps],
          note: note.trim() || `+${match.added.length}追加 / -${match.removed.length}解除`,
          diff: { added: match.added, removed: match.removed },
        });
        return { ...role, caps: [...getStagedSet(role.slug)] };
      });

      setState((prev) => ({
        ...prev,
        roles: nextRoles,
        auditLog: [...newLogs, ...prev.auditLog],
      }));
      setStagedCaps(buildStagedMap(nextRoles));
      notify(`${pendingSummary.diffs.length}件のロール変更を保存しました`);
    },
    [pendingSummary, state.roles, getStagedSet, notify]
  );

  const handleDiscardChanges = useCallback(() => {
    setStagedCaps(buildStagedMap(state.roles));
    notify('未保存の変更を破棄しました');
  }, [state.roles, notify]);

  const handleCreateRole = useCallback(
    ({ name, slug, desc, cloneFrom }: { name: string; slug: string; desc: string; cloneFrom: string }) => {
      const baseCaps = cloneFrom ? [...getStagedSet(cloneFrom)] : [];
      const newRole: RoleDef = { slug, name, desc, isCore: false, isProtected: false, caps: baseCaps };
      const log: AuditEntry = {
        id: `log-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actor: '佐藤 健太 (administrator)',
        action: cloneFrom ? 'ロールを複製作成' : '新規ロールを作成',
        target: `${name} (${slug})`,
        note: cloneFrom ? `${cloneFrom} から ${baseCaps.length}権限を複製` : '権限0から新規作成',
        diff: { added: baseCaps, removed: [] },
      };
      setState((prev) => ({
        ...prev,
        roles: [...prev.roles, newRole],
        auditLog: [log, ...prev.auditLog],
      }));
      setStagedCaps((prev) => ({ ...prev, [slug]: new Set(baseCaps) }));
      setSelectedRoleSlug(slug);
      setActiveSection('roles');
      notify(`ロール「${name}」を作成しました`);
    },
    [getStagedSet, notify]
  );

  const handleEditRoleSave = useCallback(
    (slug: string, name: string, desc: string) => {
      setState((prev) => ({
        ...prev,
        roles: prev.roles.map((r) => (r.slug === slug ? { ...r, name, desc } : r)),
      }));
      notify(`ロール「${name}」の情報を更新しました`);
    },
    [notify]
  );

  const handleResetRoleDefault = useCallback(
    (roleSlug: string) => {
      const defaults = WP_DEFAULT_ROLE_CAPS[roleSlug];
      if (!defaults) return;
      setStagedCaps((prev) => ({ ...prev, [roleSlug]: new Set(defaults) }));
      notify('WordPress初期権限にステージングしました（保存で確定）');
    },
    [notify]
  );

  const handleDeleteRole = useCallback(
    (roleSlug: string) => {
      const target = state.roles.find((r) => r.slug === roleSlug);
      if (!target || target.isCore) return;
      const nextRoles = state.roles.filter((r) => r.slug !== roleSlug);
      const nextUsers = state.users.map((u) => ({
        ...u,
        primaryRole: u.primaryRole === roleSlug ? 'subscriber' : u.primaryRole,
        extraRoles: u.extraRoles.filter((er) => er !== roleSlug),
      }));
      const log: AuditEntry = {
        id: `log-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actor: '佐藤 健太 (administrator)',
        action: 'カスタムロールを削除',
        target: `${target.name} (${target.slug})`,
        note: 'カスタムロールを削除しました',
        diff: { added: [], removed: target.caps },
      };
      setState((prev) => ({
        ...prev,
        roles: nextRoles,
        users: nextUsers,
        auditLog: [log, ...prev.auditLog],
      }));
      setStagedCaps((prev) => {
        const copy = { ...prev };
        delete copy[roleSlug];
        return copy;
      });
      if (selectedRoleSlug === roleSlug) {
        setSelectedRoleSlug(nextRoles[0]?.slug ?? 'administrator');
      }
      notify(`ロール「${target.name}」を削除しました`);
    },
    [state.roles, state.users, selectedRoleSlug, notify]
  );

  const handleAddCustomCap = useCallback(
    (cap: CapabilityDef, grantToCurrent: boolean) => {
      setState((prev) => ({
        ...prev,
        capabilities: [...prev.capabilities, cap],
        roles: prev.roles.map((r) =>
          r.slug === 'administrator' ? { ...r, caps: [...r.caps, cap.slug] } : r
        ),
      }));
      setStagedCaps((prev) => {
        const next = { ...prev };
        next.administrator = new Set([...(next.administrator ?? []), cap.slug]);
        if (grantToCurrent && selectedRoleSlug !== 'administrator') {
          next[selectedRoleSlug] = new Set([...(next[selectedRoleSlug] ?? []), cap.slug]);
        }
        return next;
      });
      notify(`カスタム権限「${cap.slug}」を追加しました`);
    },
    [selectedRoleSlug, notify]
  );

  const handleSaveUser = useCallback(
    (updated: UserRecord) => {
      const log: AuditEntry = {
        id: `log-${Date.now()}`,
        timestamp: new Date().toISOString(),
        actor: '佐藤 健太 (administrator)',
        action: 'ユーザー個別権限を更新',
        target: `${updated.name} (${updated.username})`,
        note: `主ロール: ${updated.primaryRole}${updated.extraRoles.length ? ` / 追加: ${updated.extraRoles.join(', ')}` : ''}`,
        diff: { added: updated.grantCaps, removed: updated.denyCaps },
      };
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === updated.id ? updated : u)),
        auditLog: [log, ...prev.auditLog],
      }));
      notify(`${updated.name} の権限設定を保存しました`);
    },
    [notify]
  );

  const handleRollbackAudit = useCallback(
    (entry: AuditEntry) => {
      if (!entry.roleSlug || !entry.snapshotBefore) return;
      const role = state.roles.find((r) => r.slug === entry.roleSlug);
      if (!role) {
        notify('対象のロールが存在しません');
        return;
      }
      setStagedCaps((prev) => ({
        ...prev,
        [role.slug]: new Set(entry.snapshotBefore),
      }));
      setSelectedRoleSlug(role.slug);
      setActiveSection('roles');
      notify(`「${role.name}」を変更前の状態にステージングしました。確認して保存してください。`);
    },
    [state.roles, notify]
  );

  const handleImportJson = useCallback(
    (raw: string): string | null => {
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || !Array.isArray(parsed.roles)) {
          return 'roles 配列が見つかりません。';
        }
        const nextCaps = [...state.capabilities];
        const nextRoles = [...state.roles];
        const nextStaged = { ...stagedCaps };
        let count = 0;

        for (const item of parsed.roles) {
          if (!item.slug || !item.capabilities) continue;
          const caps = Object.entries(item.capabilities)
            .filter(([, v]) => Boolean(v))
            .map(([k]) => k);
          caps.forEach((slug) => {
            if (!nextCaps.some((c) => c.slug === slug)) {
              nextCaps.push({
                slug,
                group: 'custom',
                label: slug,
                desc: 'JSONからインポートされた権限',
                risk: 'low',
              });
            }
          });
          const existing = nextRoles.find((r) => r.slug === item.slug);
          if (existing) {
            if (!existing.isProtected) {
              nextStaged[existing.slug] = new Set(caps);
              count++;
            }
          } else {
            nextRoles.push({
              slug: item.slug,
              name: item.name || item.slug,
              desc: item.desc || 'インポートされたカスタムロール',
              isCore: false,
              isProtected: false,
              caps,
            });
            nextStaged[item.slug] = new Set(caps);
            count++;
          }
        }

        setState((prev) => ({ ...prev, capabilities: nextCaps, roles: nextRoles }));
        setStagedCaps(nextStaged);
        setActiveSection('roles');
        notify(`${count}件のロールをインポートしました`);
        return null;
      } catch (e) {
        return `JSONの解析に失敗しました: ${(e as Error).message}`;
      }
    },
    [state.capabilities, state.roles, stagedCaps, notify]
  );

  const handleFactoryReset = useCallback(() => {
    const fresh = createInitialState();
    setState(fresh);
    setStagedCaps(buildStagedMap(fresh.roles));
    setSelectedRoleSlug('editor');
    notify('初期デモデータにリセットしました');
  }, [notify]);

  const currentRole = state.roles.find((r) => r.slug === selectedRoleSlug) ?? state.roles[0];

  const pageMeta = useMemo(() => {
    switch (activeSection) {
      case 'roles':
        return {
          title: `${currentRole.name} の権限`,
          subTitle: `ロール（${currentRole.slug}）に付与される WordPress Capability を DataViews で検索・フィルタ・一括編集できます。`,
          badge: currentRole.isCore ? 'WordPress標準' : 'カスタムロール',
        };
      case 'compare':
        return {
          title: 'ロール比較マトリクス',
          subTitle: '複数ロール間の権限差を横並びで比較し、セルをクリックして直接ON/OFFできます。',
          badge: `${state.roles.length}ロール`,
        };
      case 'users':
        return {
          title: 'ユーザー別ロール＆権限',
          subTitle: '複数ロールの兼任（Secondary Roles）および個別許可・個別拒否と最終的な実効権限を管理します。',
          badge: `${state.users.length}名`,
        };
      case 'export':
        return {
          title: '監査ログ・コード出力',
          subTitle: '権限変更の監査履歴からのロールバック、および PHP / WP-CLI / JSON 出力を行います。',
          badge: `履歴 ${state.auditLog.length}件`,
        };
    }
  }, [activeSection, currentRole, state.roles.length, state.users.length, state.auditLog.length]);

  const handleToggleSidebar = useCallback(() => {
    if (isMobile) {
      setMobileDrawerOpen((prev) => !prev);
    } else {
      setDesktopSidebarOpen((prev) => !prev);
    }
  }, [isMobile]);

  return (
    <SlotFillProvider>
      <div className="rolecake-site-shell">
        {/* Site Editor-style Left Dark Navigation Sidebar + Mobile Drawer */}
        <AdminSidebar
          activeSection={activeSection}
          onSelectSection={setActiveSection}
          roles={state.roles}
          totalCapabilities={state.capabilities.length}
          selectedRoleSlug={currentRole.slug}
          onSelectRole={setSelectedRoleSlug}
          getStagedSet={getStagedSet}
          getRoleDiff={getRoleDiff}
          getUsersCountForRole={getUsersCountForRole}
          pendingCount={pendingSummary.totalChanges}
          onCreateRole={() => setCreateDialog({ open: true, cloneFrom: '' })}
          desktopOpen={!isMobile && desktopSidebarOpen}
          mobileOpen={mobileDrawerOpen}
          onMobileOpenChange={setMobileDrawerOpen}
        />

        {/* Light Admin Canvas framed inside the Dark Site Editor Shell */}
        <div className="rolecake-canvas-frame">
          <ThemeProvider
            color={{
              primary: primaryColor,
              background: ADMIN_CONTENT_BACKGROUND,
            }}
            cornerRadius="moderate"
          >
            <div className="rolecake-canvas-surface">
              {/* Inject Left Sidebar / Drawer Toggle into @wordpress/admin-ui Page header */}
              <Page.SidebarToggleFill>
                <IconButton
                  icon={drawerLeft}
                  label={
                    isMobile
                      ? 'ナビゲーションドロワーを開く'
                      : desktopSidebarOpen
                        ? 'サイドバーを折りたたむ'
                        : 'サイドバーを開く'
                  }
                  variant="minimal"
                  tone="neutral"
                  size="compact"
                  aria-expanded={isMobile ? mobileDrawerOpen : desktopSidebarOpen}
                  onClick={handleToggleSidebar}
                />
              </Page.SidebarToggleFill>

              <Page
                title={pageMeta.title}
                subTitle={pageMeta.subTitle}
                badges={<Badge intent="informational">{pageMeta.badge}</Badge>}
                actions={
                  <Stack direction="row" gap="xs" align="center">
                    {pendingSummary.totalChanges > 0 && (
                      <Button
                        variant="outline"
                        tone="brand"
                        size="compact"
                        onClick={() => setDiffOpen(true)}
                      >
                        {`未保存 ${pendingSummary.totalChanges}件を保存`}
                      </Button>
                    )}
                    <Button
                      variant="solid"
                      tone="brand"
                      size="compact"
                      onClick={() => setCreateDialog({ open: true, cloneFrom: '' })}
                    >
                      <Button.Icon icon={plus} />
                      新規ロール
                    </Button>
                  </Stack>
                }
                hasPadding
                showSidebarToggle
                className="rolecake-admin-page"
              >
                <div className="rolecake-page-body">
                  {activeSection === 'roles' && (
                    <CapabilitiesView
                      role={currentRole}
                      capabilities={state.capabilities}
                      getStagedSet={getStagedSet}
                      getRoleDiff={getRoleDiff}
                      getUsersCountForRole={getUsersCountForRole}
                      onToggleCap={handleToggleCap}
                      onBulkSetCaps={handleBulkSetCaps}
                      onCloneRole={(slug) => setCreateDialog({ open: true, cloneFrom: slug })}
                      onEditRole={(slug) =>
                        setEditRoleTarget(state.roles.find((r) => r.slug === slug) ?? null)
                      }
                      onResetRoleDefault={handleResetRoleDefault}
                      onDeleteRole={(slug) =>
                        setDeleteRoleTarget(state.roles.find((r) => r.slug === slug) ?? null)
                      }
                      onAddCustomCap={() => setAddCapOpen(true)}
                      onJumpToUsers={(slug) => {
                        setUsersRoleFilter(slug);
                        setActiveSection('users');
                      }}
                    />
                  )}

                  {activeSection === 'compare' && (
                    <CompareView
                      roles={state.roles}
                      capabilities={state.capabilities}
                      getStagedSet={getStagedSet}
                      onToggleCap={handleToggleCap}
                    />
                  )}

                  {activeSection === 'users' && (
                    <UsersView
                      users={state.users}
                      roles={state.roles}
                      capabilities={state.capabilities}
                      initialRoleFilter={usersRoleFilter}
                      getStagedSet={getStagedSet}
                      onSaveUser={handleSaveUser}
                    />
                  )}

                  {activeSection === 'export' && (
                    <AuditExportView
                      roles={state.roles}
                      auditLog={state.auditLog}
                      hasPendingChanges={pendingSummary.totalChanges > 0}
                      getStagedSet={getStagedSet}
                      onRollbackAudit={handleRollbackAudit}
                      onOpenImport={() => setImportOpen(true)}
                      onFactoryReset={handleFactoryReset}
                      onNotify={notify}
                    />
                  )}
                </div>
              </Page>

              {/* Pending Staged Changes Floating Notice */}
              {pendingSummary.totalChanges > 0 && (
                <div className="rolecake-pending-dock">
                  <Notice.Root intent="info">
                    <Notice.Title>
                      {`${pendingSummary.diffs.length}ロールで計${pendingSummary.totalChanges}件の未保存変更（+${pendingSummary.totalAdded} / -${pendingSummary.totalRemoved}）`}
                    </Notice.Title>
                    <Notice.Actions>
                      <Notice.ActionButton variant="minimal" onClick={handleDiscardChanges}>
                        破棄
                      </Notice.ActionButton>
                      <Notice.ActionButton variant="solid" onClick={() => setDiffOpen(true)}>
                        差分を確認して保存
                      </Notice.ActionButton>
                    </Notice.Actions>
                  </Notice.Root>
                </div>
              )}

              {/* Dialogs rendered inside the light ThemeProvider so overlays match admin canvas */}
              <CreateRoleDialog
                open={createDialog.open}
                cloneFromSlug={createDialog.cloneFrom}
                roles={state.roles}
                getStagedSet={getStagedSet}
                onClose={() => setCreateDialog({ open: false, cloneFrom: '' })}
                onCreate={handleCreateRole}
              />

              <EditRoleDialog
                role={editRoleTarget}
                onClose={() => setEditRoleTarget(null)}
                onSave={handleEditRoleSave}
              />

              <AddCustomCapDialog
                open={addCapOpen}
                capabilities={state.capabilities}
                selectedRoleName={currentRole.name}
                onClose={() => setAddCapOpen(false)}
                onAdd={handleAddCustomCap}
              />

              <DiffReviewDialog
                open={diffOpen}
                diffs={pendingSummary.diffs}
                capabilities={state.capabilities}
                onClose={() => setDiffOpen(false)}
                onConfirm={handleCommitChanges}
              />

              <DeleteRoleDialog
                role={deleteRoleTarget}
                assignedUsers={deleteRoleTarget ? getUsersCountForRole(deleteRoleTarget.slug) : 0}
                onClose={() => setDeleteRoleTarget(null)}
                onDelete={handleDeleteRole}
              />

              <ImportJsonDialog
                open={importOpen}
                onClose={() => setImportOpen(false)}
                onImport={handleImportJson}
              />

              {/* Snackbar notifications (@wordpress/components) */}
              <div className="rolecake-snackbar-dock">
                <SnackbarList notices={toasts} onRemove={dismissToast} />
              </div>
            </div>
          </ThemeProvider>
        </div>
      </div>
    </SlotFillProvider>
  );
}

export function App() {
  const adminColors = useMemo(() => {
    try {
      const detected = getAdminThemeColors();
      return {
        primary: detected?.primary || '#3858e9',
        background: detected?.background || '#1d2327',
      };
    } catch {
      return {
        primary: '#3858e9',
        background: '#1d2327',
      };
    }
  }, []);

  return (
    <ThemeProvider
      isRoot
      color={{
        primary: adminColors.primary,
        background: adminColors.background,
      }}
      cornerRadius="moderate"
    >
      <RolecakeWorkspace primaryColor={adminColors.primary} />
    </ThemeProvider>
  );
}

export default App;
