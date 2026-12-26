'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { revokeMyComparisonRecordAction } from '@/actions/owner-comparison-share.actions';

export function OwnerShareRevoke({ recordId, expiresAt }: { recordId: string; expiresAt: string }) {
    const router = useRouter();
    const [confirmation, setConfirmation] = useState<{recordId:string; expiresAt:string} | null>(null);
    const [pending, startTransition] = useTransition();
    const [revoked, setRevoked] = useState(false);
    const [error, setError] = useState('');
    const start = useRef<HTMLButtonElement>(null);
    const cancel = useRef<HTMLButtonElement>(null);
    const stale = confirmation !== null && (confirmation.recordId !== recordId || confirmation.expiresAt !== expiresAt);
    useEffect(() => { if (confirmation) cancel.current?.focus(); }, [confirmation]);
    if (revoked) return <p role="status" className="text-sm font-semibold text-navy-800">Expiring link revoked. Direct public college links and copies already downloaded are unaffected.</p>;

    return <div className="space-y-2">
        {confirmation === null ? <Button ref={start} type="button" variant="outline" size="md" onClick={() => { setError(''); setConfirmation({recordId,expiresAt}); }}>Revoke expiring link</Button>
            : <div className="space-y-2 rounded-xl border border-line bg-navy-50/40 p-3">
                <p className="font-bold text-sm text-navy-900">Revoke this exact expiring link?</p>
                <p className="text-xs text-ink-soft">The original capability will no longer open this comparison. This cannot remove previous copies, other public links or saved colleges.</p>
                {stale && <p role="alert" className="text-xs font-bold text-red-alert">This record changed. Review it again before confirming.</p>}
                <div className="flex flex-wrap gap-2">
                    <Button ref={cancel} type="button" variant="outline" size="md" disabled={pending}
                        onClick={() => { setConfirmation(null); setError(''); requestAnimationFrame(() => start.current?.focus()); }}>Keep link</Button>
                    <Button type="button" variant="danger" size="md" disabled={pending || stale} loading={pending}
                        onClick={() => {
                            if (pending || stale || !confirmation) return;
                            startTransition(async () => {
                                setError('');
                                try {
                                    const result = await revokeMyComparisonRecordAction({ recordId: confirmation.recordId, expectedExpiry: confirmation.expiresAt });
                                    if (!result.ok) { setError(result.error); return; }
                                    setRevoked(true);
                                    router.refresh();
                                } catch { setError('Could not confirm revocation. Refresh this record before trying again.'); }
                            });
                        }}>Confirm revocation</Button>
                </div>
            </div>}
        {error && <div className="space-y-2">
            <p role="alert" className="text-xs font-semibold text-red-alert">{error}</p>
            <Button type="button" variant="outline" size="md" disabled={pending} onClick={() => router.refresh()}>Refresh share status</Button>
        </div>}
    </div>;
}
