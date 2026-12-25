'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Trash2 } from 'lucide-react';
import { removeSavedItemAction } from '@/actions/saved.actions';

export function SavedItemRemoveButton({ id, name }: { id: string; name?: string }) {
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);

    return (
        <div className="min-w-0">
            <button type="button" aria-label={name ? `Remove ${name} from saved items` : 'Remove from saved items'} disabled={pending} aria-busy={pending || undefined}
                onClick={() => startTransition(async () => {
                    setError(null);
                    try {
                        const result = await removeSavedItemAction(id);
                        if (result.ok) router.refresh();
                        else setError(result.error || 'Could not remove this item. Try again.');
                    } catch {
                        setError('Could not remove this item. Try again.');
                    }
                })}
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-white text-ink-soft transition-colors hover:border-red-alert/40 hover:text-red-alert focus-visible:outline-2 focus-visible:outline-red-alert disabled:opacity-50"
            >
                {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Trash2 className="h-4 w-4" aria-hidden />}
            </button>
            {error ? <p role="alert" className="mt-1 max-w-[200px] break-words text-xs text-red-alert">{error}</p> : null}
        </div>
    );
}
