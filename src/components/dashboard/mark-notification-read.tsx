'use client';

import { useState, useTransition } from 'react';
import { markMyNotificationReadAction } from '@/actions/notification-read.actions';

export function MarkNotificationRead({ id, title }: { id: string; title: string }) {
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState('');
    const [done, setDone] = useState(false);

    return <div>
        <button type="button" disabled={pending || done} aria-label={`Mark ${title} as read`} aria-busy={pending || undefined}
            onClick={() => startTransition(async () => {
                setError('');
                try {
                    const result = await markMyNotificationReadAction(id);
                    if (!result.ok) { setError(result.error); return; }
                    setDone(true);
                } catch { setError('Could not mark this notification as read. Try again.'); }
            })}
            className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-xs font-bold text-navy-700 hover:bg-navy-50 disabled:opacity-60">
            {pending ? 'Updating…' : done ? 'Read' : 'Mark as read'}
        </button>
        {error && <p role="alert" className="mt-1 break-words text-xs font-semibold text-red-alert">{error}</p>}
    </div>;
}
