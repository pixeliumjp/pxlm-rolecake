import { useEffect, useState } from 'react';
import {
  CheckboxControl,
  SelectControl,
  TextareaControl,
  TextControl,
} from '@wordpress/components';
import { Badge, Button, Card, Dialog, Notice, Stack, Text } from '@wordpress/ui';
import {
  slugify,
  type CapabilityDef,
  type RiskLevel,
  type RoleDef,
} from '../data/wpCatalog';

export interface RoleDiffItem {
  role: RoleDef;
  added: string[];
  removed: string[];
}

/* 1. Create / Clone Role Dialog */
export function CreateRoleDialog({
  open,
  cloneFromSlug,
  roles,
  getStagedSet,
  onClose,
  onCreate,
}: {
  open: boolean;
  cloneFromSlug: string;
  roles: RoleDef[];
  getStagedSet: (slug: string) => Set<string>;
  onClose: () => void;
  onCreate: (payload: { name: string; slug: string; desc: string; cloneFrom: string }) => void;
}) {
  const source = cloneFromSlug ? roles.find((r) => r.slug === cloneFromSlug) : undefined;
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [cloneFrom, setCloneFrom] = useState('');
  const [desc, setDesc] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setName(source ? `${source.name} (コピー)` : '');
      setSlug(source ? `${source.slug}_copy` : '');
      setSlugTouched(Boolean(source));
      setCloneFrom(cloneFromSlug);
      setDesc(source ? source.desc : '');
      setError('');
    }
  }, [open, cloneFromSlug]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSlug = slugify(slug);
    if (!name.trim()) {
      setError('表示名を入力してください。');
      return;
    }
    if (!cleanSlug || !/^[a-z][a-z0-9_]*$/.test(cleanSlug)) {
      setError('スラッグは英小文字で始まり、英小文字・数字・アンダースコアのみ使用できます。');
      return;
    }
    if (roles.some((r) => r.slug === cleanSlug)) {
      setError(`スラッグ「${cleanSlug}」はすでに使用されています。`);
      return;
    }
    onCreate({ name: name.trim(), slug: cleanSlug, desc: desc.trim(), cloneFrom });
    onClose();
  };

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Popup style={{ width: 'min(520px, 95vw)' }}>
        <Dialog.Header>
          <Stack direction="row" justify="space-between" align="center" style={{ width: '100%' }}>
            <Dialog.Title>{source ? 'ロールを複製' : '新規ロールを作成'}</Dialog.Title>
            <Dialog.CloseIconButton />
          </Stack>
        </Dialog.Header>
        <form onSubmit={handleSubmit}>
          <Dialog.Content>
            <Stack direction="column" gap="md">
              {error && (
                <Notice.Root intent="error">
                  <Notice.Description>{error}</Notice.Description>
                </Notice.Root>
              )}
              <TextControl
                __next40pxDefaultSize
                __nextHasNoMarginBottom
                label="表示名"
                placeholder="例: コンテンツレビュアー"
                value={name}
                onChange={(val) => {
                  setName(val);
                  if (!slugTouched) setSlug(slugify(val));
                }}
              />
              <TextControl
                __next40pxDefaultSize
                __nextHasNoMarginBottom
                label="ロールスラッグ"
                help="英小文字・数字・アンダースコア (例: content_reviewer)"
                value={slug}
                onChange={(val) => {
                  setSlug(val);
                  setSlugTouched(true);
                  setError('');
                }}
              />
              <SelectControl
                __next40pxDefaultSize
                __nextHasNoMarginBottom
                label="権限のコピー元ロール"
                value={cloneFrom}
                options={[
                  { value: '', label: 'なし（権限ゼロから作成）' },
                  ...roles.map((r) => ({
                    value: r.slug,
                    label: `${r.name} (${r.slug} / ${getStagedSet(r.slug).size}権限)`,
                  })),
                ]}
                onChange={setCloneFrom}
              />
              <TextareaControl
                __nextHasNoMarginBottom
                label="説明"
                rows={2}
                placeholder="このロールの用途や対象メンバーを記載"
                value={desc}
                onChange={setDesc}
              />
            </Stack>
          </Dialog.Content>
          <Dialog.Footer>
            <Stack direction="row" justify="flex-end" gap="sm" style={{ width: '100%' }}>
              <Button type="button" variant="outline" tone="neutral" onClick={onClose}>
                キャンセル
              </Button>
              <Button type="submit" variant="solid" tone="brand">
                ロールを作成
              </Button>
            </Stack>
          </Dialog.Footer>
        </form>
      </Dialog.Popup>
    </Dialog.Root>
  );
}

/* 2. Edit Role Metadata Dialog */
export function EditRoleDialog({
  role,
  onClose,
  onSave,
}: {
  role: RoleDef | null;
  onClose: () => void;
  onSave: (slug: string, name: string, desc: string) => void;
}) {
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');

  useEffect(() => {
    if (role) {
      setName(role.name);
      setDesc(role.desc);
    }
  }, [role]);

  return (
    <Dialog.Root open={Boolean(role)} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Popup style={{ width: 'min(480px, 95vw)' }}>
        {role && (
          <>
            <Dialog.Header>
              <Stack direction="row" justify="space-between" align="center" style={{ width: '100%' }}>
                <Dialog.Title>ロール情報を編集</Dialog.Title>
                <Dialog.CloseIconButton />
              </Stack>
            </Dialog.Header>
            <Dialog.Content>
              <Stack direction="column" gap="md">
                <TextControl
                  __next40pxDefaultSize
                  __nextHasNoMarginBottom
                  label="スラッグ（変更不可）"
                  value={role.slug}
                  disabled
                  onChange={() => {}}
                />
                <TextControl
                  __next40pxDefaultSize
                  __nextHasNoMarginBottom
                  label="表示名"
                  value={name}
                  onChange={setName}
                />
                <TextareaControl
                  __nextHasNoMarginBottom
                  label="説明"
                  rows={2}
                  value={desc}
                  onChange={setDesc}
                />
              </Stack>
            </Dialog.Content>
            <Dialog.Footer>
              <Stack direction="row" justify="flex-end" gap="sm" style={{ width: '100%' }}>
                <Button variant="outline" tone="neutral" onClick={onClose}>
                  キャンセル
                </Button>
                <Button
                  variant="solid"
                  tone="brand"
                  onClick={() => {
                    onSave(role.slug, name.trim() || role.name, desc.trim());
                    onClose();
                  }}
                >
                  更新する
                </Button>
              </Stack>
            </Dialog.Footer>
          </>
        )}
      </Dialog.Popup>
    </Dialog.Root>
  );
}

/* 3. Add Custom Capability Dialog */
export function AddCustomCapDialog({
  open,
  capabilities,
  selectedRoleName,
  onClose,
  onAdd,
}: {
  open: boolean;
  capabilities: CapabilityDef[];
  selectedRoleName: string;
  onClose: () => void;
  onAdd: (cap: CapabilityDef, grantToCurrent: boolean) => void;
}) {
  const [slug, setSlug] = useState('');
  const [label, setLabel] = useState('');
  const [desc, setDesc] = useState('');
  const [risk, setRisk] = useState<RiskLevel>('low');
  const [grantCurrent, setGrantCurrent] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setSlug('');
      setLabel('');
      setDesc('');
      setRisk('low');
      setGrantCurrent(true);
      setError('');
    }
  }, [open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = slugify(slug);
    if (!clean || !/^[a-z][a-z0-9_]*$/.test(clean)) {
      setError('英小文字・数字・アンダースコアのみで入力してください。');
      return;
    }
    if (capabilities.some((c) => c.slug === clean)) {
      setError(`権限「${clean}」はすでに存在します。`);
      return;
    }
    if (!label.trim()) {
      setError('日本語ラベルを入力してください。');
      return;
    }
    onAdd(
      {
        slug: clean,
        group: 'custom',
        label: label.trim(),
        desc: desc.trim() || 'カスタム定義された権限',
        risk,
      },
      grantCurrent
    );
    onClose();
  };

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Popup style={{ width: 'min(500px, 95vw)' }}>
        <Dialog.Header>
          <Stack direction="row" justify="space-between" align="center" style={{ width: '100%' }}>
            <Dialog.Title>カスタム権限 (Capability) を追加</Dialog.Title>
            <Dialog.CloseIconButton />
          </Stack>
        </Dialog.Header>
        <form onSubmit={handleSubmit}>
          <Dialog.Content>
            <Stack direction="column" gap="md">
              {error && (
                <Notice.Root intent="error">
                  <Notice.Description>{error}</Notice.Description>
                </Notice.Root>
              )}
              <TextControl
                __next40pxDefaultSize
                __nextHasNoMarginBottom
                label="Capability スラッグ"
                placeholder="例: manage_woocommerce_orders"
                value={slug}
                onChange={(val) => {
                  setSlug(val);
                  setError('');
                }}
              />
              <TextControl
                __next40pxDefaultSize
                __nextHasNoMarginBottom
                label="日本語ラベル"
                placeholder="例: EC注文データの管理"
                value={label}
                onChange={setLabel}
              />
              <TextControl
                __next40pxDefaultSize
                __nextHasNoMarginBottom
                label="説明"
                placeholder="この権限で実行できる操作の説明"
                value={desc}
                onChange={setDesc}
              />
              <SelectControl
                __next40pxDefaultSize
                __nextHasNoMarginBottom
                label="リスク度"
                value={risk}
                options={[
                  { value: 'low', label: '標準 (Low)' },
                  { value: 'medium', label: '中 (Medium)' },
                  { value: 'high', label: '高リスク (High)' },
                ]}
                onChange={(val) => setRisk(val as RiskLevel)}
              />
              <CheckboxControl
                __nextHasNoMarginBottom
                label={`現在編集中のロール（${selectedRoleName}）にも付与する`}
                checked={grantCurrent}
                onChange={setGrantCurrent}
              />
            </Stack>
          </Dialog.Content>
          <Dialog.Footer>
            <Stack direction="row" justify="flex-end" gap="sm" style={{ width: '100%' }}>
              <Button type="button" variant="outline" tone="neutral" onClick={onClose}>
                キャンセル
              </Button>
              <Button type="submit" variant="solid" tone="brand">
                追加する
              </Button>
            </Stack>
          </Dialog.Footer>
        </form>
      </Dialog.Popup>
    </Dialog.Root>
  );
}

/* 4. Review Diff & Commit Dialog */
export function DiffReviewDialog({
  open,
  diffs,
  capabilities,
  onClose,
  onConfirm,
}: {
  open: boolean;
  diffs: RoleDiffItem[];
  capabilities: CapabilityDef[];
  onClose: () => void;
  onConfirm: (note: string) => void;
}) {
  const [note, setNote] = useState('');

  useEffect(() => {
    if (open) setNote('');
  }, [open]);

  const riskWarnings: string[] = [];
  diffs.forEach(({ role, added }) => {
    if (role.slug !== 'administrator') {
      added.forEach((cSlug) => {
        const cap = capabilities.find((c) => c.slug === cSlug);
        if (cap && cap.risk === 'high') {
          riskWarnings.push(`${role.name} に高リスク権限「${cap.label} (${cap.slug})」が追加されます。`);
        }
      });
    }
  });

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Popup style={{ width: 'min(580px, 95vw)' }}>
        <Dialog.Header>
          <Stack direction="row" justify="space-between" align="center" style={{ width: '100%' }}>
            <Dialog.Title>変更差分の確認と保存</Dialog.Title>
            <Dialog.CloseIconButton />
          </Stack>
        </Dialog.Header>
        <Dialog.Content>
          <Stack direction="column" gap="md">
            {riskWarnings.length > 0 && (
              <Notice.Root intent="warning">
                <Notice.Title>高リスク権限の付与を確認してください</Notice.Title>
                <Notice.Description>{riskWarnings.join(' / ')}</Notice.Description>
              </Notice.Root>
            )}

            <Stack direction="column" gap="sm">
              {diffs.map(({ role, added, removed }) => (
                <Card.Root key={role.slug}>
                  <Card.Content>
                    <Stack direction="column" gap="sm">
                      <Stack direction="row" justify="space-between" align="center">
                        <Stack direction="row" align="center" gap="xs">
                          <Text variant="heading-sm">{role.name}</Text>
                          <code className="rolecake-code-slug">{role.slug}</code>
                        </Stack>
                        <Stack direction="row" gap="xs">
                          {added.length > 0 && <Badge intent="stable">{`+${added.length}`}</Badge>}
                          {removed.length > 0 && <Badge intent="high">{`-${removed.length}`}</Badge>}
                        </Stack>
                      </Stack>
                      <Stack direction="row" gap="xs" wrap="wrap">
                        {added.map((c) => (
                          <Badge key={`a-${c}`} intent="stable">{`+ ${c}`}</Badge>
                        ))}
                        {removed.map((c) => (
                          <Badge key={`r-${c}`} intent="high">{`- ${c}`}</Badge>
                        ))}
                      </Stack>
                    </Stack>
                  </Card.Content>
                </Card.Root>
              ))}
            </Stack>

            <TextControl
              __next40pxDefaultSize
              __nextHasNoMarginBottom
              label="変更メモ（監査ログに記録・任意）"
              placeholder="例: 編集者のメディア権限とSEO権限を見直し"
              value={note}
              onChange={setNote}
            />
          </Stack>
        </Dialog.Content>
        <Dialog.Footer>
          <Stack direction="row" justify="flex-end" gap="sm" style={{ width: '100%' }}>
            <Button variant="outline" tone="neutral" onClick={onClose}>
              戻る
            </Button>
            <Button
              variant="solid"
              tone="brand"
              onClick={() => {
                onConfirm(note);
                onClose();
              }}
            >
              確定して保存
            </Button>
          </Stack>
        </Dialog.Footer>
      </Dialog.Popup>
    </Dialog.Root>
  );
}

/* 5. Delete Role Dialog */
export function DeleteRoleDialog({
  role,
  assignedUsers,
  onClose,
  onDelete,
}: {
  role: RoleDef | null;
  assignedUsers: number;
  onClose: () => void;
  onDelete: (slug: string) => void;
}) {
  return (
    <Dialog.Root open={Boolean(role)} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Popup style={{ width: 'min(460px, 95vw)' }}>
        {role && (
          <>
            <Dialog.Header>
              <Stack direction="row" justify="space-between" align="center" style={{ width: '100%' }}>
                <Dialog.Title>カスタムロールを削除</Dialog.Title>
                <Dialog.CloseIconButton />
              </Stack>
            </Dialog.Header>
            <Dialog.Content>
              <Stack direction="column" gap="md">
                <Text variant="body-md">
                  {`カスタムロール「${role.name}」(${role.slug}) を削除してもよろしいですか？`}
                </Text>
                {assignedUsers > 0 && (
                  <Notice.Root intent="warning">
                    <Notice.Title>{`所属ユーザーが ${assignedUsers}名 います`}</Notice.Title>
                    <Notice.Description>
                      削除すると、主ロールに割り当てられていたユーザーは自動的に「購読者 (subscriber)」へ移行されます。
                    </Notice.Description>
                  </Notice.Root>
                )}
              </Stack>
            </Dialog.Content>
            <Dialog.Footer>
              <Stack direction="row" justify="flex-end" gap="sm" style={{ width: '100%' }}>
                <Button variant="outline" tone="neutral" onClick={onClose}>
                  キャンセル
                </Button>
                <Button
                  variant="solid"
                  tone="brand"
                  onClick={() => {
                    onDelete(role.slug);
                    onClose();
                  }}
                >
                  削除を実行
                </Button>
              </Stack>
            </Dialog.Footer>
          </>
        )}
      </Dialog.Popup>
    </Dialog.Root>
  );
}

/* 6. JSON Import Dialog */
export function ImportJsonDialog({
  open,
  onClose,
  onImport,
}: {
  open: boolean;
  onClose: () => void;
  onImport: (rawJson: string) => string | null;
}) {
  const [raw, setRaw] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setRaw('');
      setError('');
    }
  }, [open]);

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Popup style={{ width: 'min(540px, 95vw)' }}>
        <Dialog.Header>
          <Stack direction="row" justify="space-between" align="center" style={{ width: '100%' }}>
            <Dialog.Title>JSON設定をインポート</Dialog.Title>
            <Dialog.CloseIconButton />
          </Stack>
        </Dialog.Header>
        <Dialog.Content>
          <Stack direction="column" gap="md">
            <Text variant="body-sm">
              Rolecake からエクスポートした JSON データを貼り付けてロール権限を復元できます。
            </Text>
            {error && (
              <Notice.Root intent="error">
                <Notice.Description>{error}</Notice.Description>
              </Notice.Root>
            )}
            <TextareaControl
              __nextHasNoMarginBottom
              label="JSONデータ"
              rows={8}
              placeholder='{"schema":"rolecake-wp/v1","roles":[...]}'
              value={raw}
              onChange={(val) => {
                setRaw(val);
                setError('');
              }}
            />
          </Stack>
        </Dialog.Content>
        <Dialog.Footer>
          <Stack direction="row" justify="flex-end" gap="sm" style={{ width: '100%' }}>
            <Button variant="outline" tone="neutral" onClick={onClose}>
              キャンセル
            </Button>
            <Button
              variant="solid"
              tone="brand"
              onClick={() => {
                const errMsg = onImport(raw);
                if (errMsg) setError(errMsg);
                else onClose();
              }}
            >
              インポート実行
            </Button>
          </Stack>
        </Dialog.Footer>
      </Dialog.Popup>
    </Dialog.Root>
  );
}
