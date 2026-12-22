import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import {
  chevronLeft,
  chevronRightSmall,
  closeSmall,
  code,
  Icon,
  key,
  lock,
  menu,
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
  navLevel: 'root' | 'roles';
  onNavLevelChange: (level: 'root' | 'roles') => void;
  roles: RoleDef[];
  selectedRoleSlug: string;
  onSelectRole: (slug: string) => void;
  getStagedSet: (roleSlug: string) => Set<string>;
  getRoleDiff: (roleSlug: string) => { added: string[]; removed: string[] };
  pendingCount: number;
  onCreateRole: () => void;
  mobileOpen: boolean;
  onMobileOpenChange: (open: boolean) => void;
  adminUrl: string;
}

const NAV_ITEMS: {
  id: NavSectionId;
  label: string;
  icon: typeof key;
  hasSubmenu?: boolean;
}[] = [
  { id: 'roles', label: 'ロールと権限', icon: key, hasSubmenu: true },
  { id: 'compare', label: 'ロール比較', icon: table },
  { id: 'users', label: 'ユーザー権限', icon: people },
  { id: 'export', label: '履歴・出力', icon: code },
];

export function AdminSidebar({
  activeSection,
  onSelectSection,
  navLevel,
  onNavLevelChange,
  roles,
  selectedRoleSlug,
  onSelectRole,
  getStagedSet,
  getRoleDiff,
  pendingCount,
  onCreateRole,
  mobileOpen,
  onMobileOpenChange,
  adminUrl,
}: AdminSidebarProps) {
  const nested = navLevel === 'roles';
  const currentRole = roles.find((r) => r.slug === selectedRoleSlug) ?? roles[0];
  const levelRef = useRef<HTMLDivElement | null>(null);
  const toggleRef = useRef<HTMLButtonElement | null>(null);
  const previousNested = useRef(nested);
  const returnFocus = useRef(false);

  const closeMobile = useCallback(() => {
    returnFocus.current = true;
    onMobileOpenChange(false);
  }, [onMobileOpenChange]);

  useLayoutEffect(() => {
    const node = levelRef.current;
    if (!node) return;

    if (previousNested.current !== nested) {
      if (
        window.matchMedia('(min-width: 783px) and (prefers-reduced-motion: no-preference)')
          .matches
      ) {
        node.classList.add(nested ? 'is-forward' : 'is-backward');
      }
      previousNested.current = nested;
      const target = node.querySelector<HTMLElement>(
        nested ? '.rolecake-shell__back' : '[aria-current]'
      );
      target?.focus();
    }

    if (mobileOpen) {
      node.querySelector<HTMLElement>('[aria-current]')?.focus();
    } else if (returnFocus.current) {
      returnFocus.current = false;
      toggleRef.current?.focus();
    }
  }, [nested, mobileOpen]);

  useEffect(() => {
    const compact = window.matchMedia('(max-width: 782px)');
    const onResize = () => {
      if (!compact.matches) {
        onMobileOpenChange(false);
      } else if (
        levelRef.current &&
        levelRef.current.contains(document.activeElement)
      ) {
        toggleRef.current?.focus();
      }
    };
    compact.addEventListener('change', onResize);
    return () => compact.removeEventListener('change', onResize);
  }, [onMobileOpenChange]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeMobile();
      }
    };
    document.addEventListener('keydown', onEscape);
    return () => document.removeEventListener('keydown', onEscape);
  }, [mobileOpen, closeMobile]);

  const activeSectionLabel =
    activeSection === 'roles'
      ? currentRole.name
      : (NAV_ITEMS.find((i) => i.id === activeSection)?.label ?? 'Rolecake');

  const description = nested
    ? '編集するロールを選択するか、新しいカスタムロールを作成します。'
    : 'WordPress のユーザーロールと権限を一覧・比較・監査できます。';

  return (
    <aside className={`rolecake-shell__sidebar${mobileOpen ? ' is-open' : ''}`}>
      {/* Mobile Compact Header Bar (Site Editor pattern) */}
      <div className="rolecake-shell__compact">
        <button
          type="button"
          ref={toggleRef}
          className="rolecake-shell__toggle"
          aria-controls="rolecake-navigation"
          aria-expanded={mobileOpen}
          onClick={() => onMobileOpenChange(true)}
        >
          <Icon icon={menu} aria-hidden="true" />
          <span>メニュー</span>
        </button>
        <strong>{activeSectionLabel}</strong>
      </div>

      {/* Site Editor Dark Navigation Drawer / Sidebar */}
      <div className="rolecake-shell__menu" id="rolecake-navigation">
        <div
          className="rolecake-shell__level"
          ref={levelRef}
          key={nested ? 'roles-level' : 'root-level'}
          onAnimationEnd={(event) => {
            if (event.animationName === 'rolecake-menu-slide') {
              event.currentTarget.classList.remove('is-forward', 'is-backward');
            }
          }}
        >
          <div className="rolecake-shell__brand">
            {nested ? (
              <button
                type="button"
                className="rolecake-shell__back"
                onClick={() => onNavLevelChange('root')}
                aria-label="メインメニューに戻る"
                title="メインメニューに戻る"
              >
                <Icon icon={chevronLeft} aria-hidden="true" />
              </button>
            ) : (
              <a
                className="rolecake-shell__back"
                href={adminUrl}
                aria-label="WordPress に戻る"
                title="WordPress に戻る"
              >
                <Icon icon={chevronLeft} aria-hidden="true" />
              </a>
            )}

            <strong className="rolecake-shell__heading">
              {nested ? (
                <span>ロールと権限</span>
              ) : (
                <span className="rolecake-shell__brand-title">
                  <span className="rolecake-shell__logo" aria-hidden="true">
                    {rolecakeIcon}
                  </span>
                  <span>Rolecake</span>
                </span>
              )}
            </strong>

            {pendingCount > 0 && !nested && (
              <span className="rolecake-shell__pill" aria-label={`未保存の変更 ${pendingCount}件`}>
                {pendingCount}
              </span>
            )}

            <button
              type="button"
              className="rolecake-shell__close"
              onClick={closeMobile}
              aria-label="メニューを閉じる"
            >
              <Icon icon={closeSmall} aria-hidden="true" />
            </button>
          </div>

          <p className="rolecake-shell__description">{description}</p>

          <nav aria-label={nested ? 'ロール一覧' : 'Rolecake メインメニュー'}>
            {!nested ? (
              <ul>
                {NAV_ITEMS.map((item) => {
                  const selected = activeSection === item.id;
                  const showCurrentRole = item.id === 'roles';
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        className="rolecake-shell__nav-button"
                        aria-current={selected ? 'page' : undefined}
                        onClick={() => {
                          onSelectSection(item.id);
                          if (item.hasSubmenu) {
                            onNavLevelChange('roles');
                          } else {
                            onMobileOpenChange(false);
                          }
                        }}
                      >
                        <Icon icon={item.icon} aria-hidden="true" />
                        <span className="rolecake-shell__nav-label">{item.label}</span>
                        {item.hasSubmenu && (
                          <Icon icon={chevronRightSmall} aria-hidden="true" />
                        )}
                      </button>
                      {showCurrentRole && (
                        <button
                          type="button"
                          className="rolecake-shell__current"
                          onClick={() => {
                            onSelectSection('roles');
                            onNavLevelChange('roles');
                          }}
                        >
                          {`${currentRole.name} (${currentRole.slug})`}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <ul>
                {roles.map((r) => {
                  const isSelected = activeSection === 'roles' && r.slug === selectedRoleSlug;
                  const staged = getStagedSet(r.slug);
                  const diff = getRoleDiff(r.slug);
                  const diffCount = diff.added.length + diff.removed.length;
                  return (
                    <li key={r.slug}>
                      <button
                        type="button"
                        className="rolecake-shell__nav-button"
                        aria-current={isSelected ? 'page' : undefined}
                        onClick={() => {
                          onSelectRole(r.slug);
                          onSelectSection('roles');
                          onMobileOpenChange(false);
                        }}
                      >
                        <Icon icon={r.isProtected ? lock : key} aria-hidden="true" />
                        <span className="rolecake-shell__nav-label">{r.name}</span>
                        {diffCount > 0 ? (
                          <span className="rolecake-shell__pill">
                            {`+${diff.added.length}/-${diff.removed.length}`}
                          </span>
                        ) : (
                          <span className="rolecake-shell__meta">{staged.size}</span>
                        )}
                      </button>
                    </li>
                  );
                })}
                <li className="rolecake-shell__divider-item">
                  <button
                    type="button"
                    className="rolecake-shell__nav-button"
                    onClick={() => {
                      onCreateRole();
                      onMobileOpenChange(false);
                    }}
                  >
                    <Icon icon={plus} aria-hidden="true" />
                    <span className="rolecake-shell__nav-label">新規ロールを作成</span>
                  </button>
                </li>
              </ul>
            )}
          </nav>
        </div>
      </div>
    </aside>
  );
}
