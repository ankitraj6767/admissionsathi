'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Save } from 'lucide-react';
import { updateRolePermissionsAction } from '@/actions/admin/role.actions';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/field';
import { Badge } from '@/components/ui/primitives';

export interface RoleOption {
    id: string;
    key: string;
    name: string;
    permissions: string[];
    isSystem: boolean;
    revision: string;
}

/** Permission matrix editor for one role at a time. */
export function RolePermissionEditor({
    roles,
    groups,
}: {
    roles: RoleOption[];
    groups: { label: string; permissions: string[] }[];
}) {
    const router = useRouter();
    const [roleKey, setRoleKey] = useState(roles[0]?.key ?? '');
    const [selected, setSelected] = useState<string[]>(roles[0]?.permissions ?? []);
    const [revision, setRevision] = useState(roles[0]?.revision ?? '');
    const [stale, setStale] = useState(false);
    const [saving, setSaving] = useState(false);
    const [uncertain, setUncertain] = useState(false);
    const saveState = useRef<'idle' | 'saving' | 'uncertain'>('idle');
    const [message, setMessage] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const role = roles.find((item) => item.key === roleKey);
    const matrixDisabled = !role || saving || stale || uncertain || roleKey === 'super_admin';

    const switchRole = (key: string) => {
        if (saveState.current !== 'idle') return;
        setRoleKey(key);
        const next = roles.find((item) => item.key === key);
        setSelected(next?.permissions ?? []);
        setRevision(next?.revision ?? '');
        setStale(false);
        setMessage(null);
        setError(null);
    };

    const toggle = (permission: string) => {
        if (matrixDisabled || saveState.current !== 'idle') return;
        setSelected((prev) =>
            prev.includes(permission) ? prev.filter((item) => item !== permission) : [...prev, permission],
        );
    };

    const toggleGroup = (permissions: string[], enable: boolean) => {
        if (matrixDisabled || saveState.current !== 'idle') return;
        setSelected((prev) =>
            enable
                ? Array.from(new Set([...prev, ...permissions]))
                : prev.filter((item) => !permissions.includes(item)),
        );
    };

    const save = async () => {
        if (matrixDisabled || saveState.current !== 'idle') return;
        saveState.current = 'saving';
        setSaving(true);
        setError(null);
        setMessage(null);
        try {
            const result = await updateRolePermissionsAction({ roleKey, permissions: selected, expectedRevision: revision });
            if (result.ok) {
                setRevision(result.data.revision);
                setMessage(result.message ?? 'Saved.');
                router.refresh();
            } else {
                setError(result.error);
                setStale(result.code === 'STALE');
            }
        } catch {
            // A lost reply is not proof that a permission edit failed.
            // Keep the reviewed draft visible and reload before another write.
            saveState.current = 'uncertain';
            setUncertain(true);
            setMessage(null);
            setError(null);
        } finally {
            if (saveState.current === 'saving') saveState.current = 'idle';
            setSaving(false);
        }
    };

    return (
        <section className="rounded-panel border border-line bg-white p-4 shadow-card">
            <div className="mb-3 flex flex-wrap items-end gap-3">
                <label className="text-[12px] font-bold text-ink">
                    Role
                    <Select
                        className="mt-1 w-[240px]"
                        value={roleKey}
                        onChange={(e) => switchRole(e.target.value)}
                        options={roles.map((item) => ({ label: item.name, value: item.key }))}
                        aria-label="Select role"
                        disabled={saving || uncertain}
                    />
                </label>

                <span className="flex items-center gap-2">
                    <Badge tone="neutral" size="lg">
                        {selected.length} permissions
                    </Badge>
                    {role?.isSystem ? <Badge tone="amber" size="lg">System role</Badge> : null}
                </span>

                <Button className="ml-auto" variant="primary" size="sm" onClick={save} loading={saving} disabled={matrixDisabled}>
                    <Save className="h-3.5 w-3.5" aria-hidden />
                    Save permissions
                </Button>
            </div>

            {uncertain ? <div role="alert" className="mb-3 space-y-2 rounded-xl border border-orange-200 bg-orange-50 p-3 text-sm text-ink">
                <p>The role permission change could not be confirmed. It may already have been saved. Reload and review the current permissions before making another change. Unsaved local choices will be discarded.</p>
                <Button type="button" variant="outline" size="sm" onClick={() => {
                    if (window.confirm('Reload role editor and discard unsaved local choices?')) window.location.reload();
                }}>Reload role editor</Button>
            </div> : null}
            {message ? (
                <p role="status" className="mb-3 rounded-[10px] border border-green/30 bg-green-50 px-3 py-2 text-[12.5px] font-semibold text-green">
                    {message}
                </p>
            ) : null}
            {error ? (
                <p role="alert" className="mb-3 rounded-[10px] border border-red-100 bg-red-50 px-3 py-2 text-[12.5px] font-semibold text-red-alert">
                    {error}
                    {stale ? <button type="button" className="ml-2 underline" onClick={() => window.location.reload()}>Reload role editor</button> : null}
                </p>
            ) : null}

            {roleKey === 'super_admin' ? <p className="mb-3 rounded-[10px] bg-page p-3 text-[12px] text-ink-soft">The Super Admin role is immutable to preserve recovery access.</p> : null}
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {groups.map((group) => {
                    const allSelected = group.permissions.every((permission) => selected.includes(permission));
                    return (
                        <fieldset key={group.label} disabled={matrixDisabled} className="rounded-[12px] border border-line p-3">
                            <legend className="flex items-center gap-2 px-1 text-[11.5px] font-bold uppercase tracking-wide text-navy-700">
                                {group.label}
                                <button
                                    type="button"
                                    // The first legend is exempt from disabled fieldset semantics.
                                    disabled={matrixDisabled}
                                    aria-label={(allSelected ? 'Clear ' : 'Select all ') + group.label + ' permissions'}
                                    onClick={() => toggleGroup(group.permissions, !allSelected)}
                                    className="text-[10px] font-semibold normal-case text-orange hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {allSelected ? 'clear' : 'select all'}
                                </button>
                            </legend>

                            <ul className="space-y-1">
                                {group.permissions.map((permission) => (
                                    <li key={permission}>
                                        <label className="flex items-center gap-2 text-[12px] text-ink">
                                            <input
                                                type="checkbox"
                                                checked={selected.includes(permission)}
                                                onChange={() => toggle(permission)}
                                                className="h-3.5 w-3.5 accent-orange"
                                            />
                                            <span className="font-mono text-[11px]">{permission}</span>
                                        </label>
                                    </li>
                                ))}
                            </ul>
                        </fieldset>
                    );
                })}
            </div>
        </section>
    );
}
