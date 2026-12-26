'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';

/** Refresh the current authenticated route, preserving its selected page/filter. */
export function DashboardReadUnavailable({ title, description = 'We could not confirm these account records. Try loading again; this does not mean the list is empty.' }: { title: string; description?: string }) {
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    return <div role="status" aria-busy={pending || undefined} className="rounded-2xl border border-line bg-white p-4">
        <h3 className="text-base font-extrabold text-navy-900">{title}</h3>
        <p className="mt-1 text-sm leading-relaxed text-ink-soft">{description}</p>
        <button type="button" disabled={pending} onClick={() => startTransition(() => router.refresh())} className="mt-3 inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700 hover:bg-navy-50 disabled:opacity-60">
            {pending ? 'Retrying…' : 'Retry loading'}
        </button>
    </div>;
}
