'use client';

import { useId, useState } from 'react';
import { Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** The receipt is not written to browser storage, a URL or analytics. Copy
 * is an explicit local action; selection remains available if clipboard fails. */
export function PrivateReceiptReference({ reference, dark = false }: { reference: string; dark?: boolean }) {
    const id = useId();
    const [notice, setNotice] = useState('');
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(reference);
            setNotice('Reference copied.');
        } catch {
            setNotice('Copy is unavailable. Select the reference text above and copy it manually.');
        }
    };
    return (
        <div className="mt-3 min-w-0">
            <label htmlFor={id} className={cn('block text-xs font-semibold', dark ? 'text-white/80' : 'text-ink-soft')}>Your reference</label>
            <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
                <input id={id} readOnly value={reference} onFocus={event => event.target.select()}
                    className={cn('min-h-11 min-w-0 max-w-full rounded-lg border px-2 py-2 text-center text-sm font-bold tracking-wide',
                        dark ? 'border-white/30 bg-white/10 text-white' : 'border-line bg-white text-ink')} />
                <Button type="button" size="md" variant={dark ? 'outlineWhite' : 'outline'} onClick={copy}>
                    <Copy className="h-4 w-4" aria-hidden /> Copy reference
                </Button>
            </div>
            {notice ? <p role="status" className={cn('mt-1 text-xs', dark ? 'text-white/80' : 'text-ink-soft')}>{notice}</p> : null}
        </div>
    );
}
