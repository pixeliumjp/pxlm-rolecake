import {
  createInitialState,
  DEFAULT_CAPABILITIES,
  type AuditEntry,
  type CapabilityDef,
  type RolecakeState,
  type RoleDef,
  type UserRecord,
} from '../data/wpCatalog';

export interface RolecakeBootConfig {
  restUrl: string;
  nonce: string;
  site?: string;
}

declare global {
  interface Window {
    rolecakeBoot?: RolecakeBootConfig;
  }
}

export function getBootConfig(): RolecakeBootConfig | null {
  if (typeof window === 'undefined' || !window.rolecakeBoot?.restUrl) {
    return null;
  }
  return window.rolecakeBoot;
}

export function isWordPressRestMode(): boolean {
  return getBootConfig() !== null;
}

async function wpRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const boot = getBootConfig();
  if (!boot) {
    throw new Error('WordPress REST boot config is not available.');
  }

  const base = boot.restUrl.endsWith('/') ? boot.restUrl : `${boot.restUrl}/`;
  const cleanPath = path.replace(/^\/+/, '');
  const response = await fetch(`${base}${cleanPath}`, {
    ...options,
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      'X-WP-Nonce': boot.nonce,
      ...(options.headers || {}),
    },
  });

  const text = await response.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message =
      (data && typeof data === 'object' && 'message' in data && typeof (data as { message?: unknown }).message === 'string'
        ? (data as { message: string }).message
        : '') || `HTTP ${response.status}`;
    throw new Error(message);
  }

  return data as T;
}

const DEFAULT_ROLE_DESC_MAP: Record<string, string> = Object.fromEntries(
  createInitialState().roles.map((r) => [r.slug, r.desc])
);

function buildCapabilitiesCatalog(roles: RoleDef[], users: UserRecord[]): CapabilityDef[] {
  const catalog: CapabilityDef[] = DEFAULT_CAPABILITIES.map((c) => ({ ...c }));
  const known = new Set(catalog.map((c) => c.slug));

  const discover = (slug: string) => {
    if (!slug || known.has(slug)) return;
    known.add(slug);
    const isLegacyLevel = /^level_[0-9]+$/.test(slug);
    catalog.push({
      slug,
      group: isLegacyLevel ? 'core' : 'custom',
      label: isLegacyLevel ? `旧ユーザーレベル (${slug})` : slug,
      desc: isLegacyLevel
        ? '旧バージョンの WordPress 互換レベル権限（非推奨）'
        : 'サイトまたはプラグインで登録されているカスタム権限',
      risk: 'low',
      deprecated: isLegacyLevel,
    });
  };

  roles.forEach((r) => r.caps.forEach(discover));
  users.forEach((u) => {
    u.grantCaps.forEach(discover);
    u.denyCaps.forEach(discover);
  });

  return catalog;
}

export async function fetchWordPressState(): Promise<RolecakeState> {
  const [rawRoles, users, auditLog] = await Promise.all([
    wpRequest<RoleDef[]>('roles'),
    wpRequest<UserRecord[]>('users'),
    wpRequest<AuditEntry[]>('audit-log'),
  ]);

  const roles = rawRoles.map((r) => ({
    ...r,
    desc: r.desc || DEFAULT_ROLE_DESC_MAP[r.slug] || '',
  }));

  const capabilities = buildCapabilitiesCatalog(roles, users);

  return {
    capabilities,
    roles,
    users,
    auditLog: Array.isArray(auditLog) ? auditLog : [],
  };
}

export async function apiCreateRole(payload: {
  slug: string;
  name: string;
  desc: string;
  caps: string[];
  note?: string;
}): Promise<RoleDef> {
  return wpRequest<RoleDef>('roles', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function apiUpdateRole(
  slug: string,
  payload: {
    name?: string;
    desc?: string;
    caps?: string[];
    note?: string;
  }
): Promise<{ slug: string; added: string[]; removed: string[] }> {
  return wpRequest<{ slug: string; added: string[]; removed: string[] }>(`roles/${encodeURIComponent(slug)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function apiDeleteRole(slug: string): Promise<{ deleted: string }> {
  return wpRequest<{ deleted: string }>(`roles/${encodeURIComponent(slug)}`, {
    method: 'DELETE',
  });
}

export async function apiUpdateUser(user: UserRecord): Promise<UserRecord> {
  return wpRequest<UserRecord>(`users/${encodeURIComponent(user.id)}`, {
    method: 'PUT',
    body: JSON.stringify({
      primaryRole: user.primaryRole,
      extraRoles: user.extraRoles,
      grantCaps: user.grantCaps,
      denyCaps: user.denyCaps,
    }),
  });
}
