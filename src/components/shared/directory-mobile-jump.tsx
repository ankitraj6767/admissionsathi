'use client';

import { ArrowDown } from 'lucide-react';

/** Bring the existing mobile filters and results into view without changing
 * the route, fragment, query, pending state, or browser history. */
export function DirectoryMobileJump({ targetId }: { targetId: string }) {
    function jump() {
        const target = document.getElementById(targetId);
        if (!target) return;
        const filter = target.querySelector<HTMLButtonElement>('[data-directory-filter-trigger]:not(:disabled)');
        // The stable group is a fallback while the Suspense-wrapped filter
        // hydrates. Move keyboard focus as well as the viewport.
        (filter ?? target).focus({ preventScroll: true });
        // The global 96px scroll-padding keeps controls below the sticky
        // header. Instant scrolling also honors reduced-motion preference.
        target.scrollIntoView({ behavior: 'instant', block: 'start', inline: 'nearest' });
    }

    return <button
        type="button"
        onClick={jump}
        className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-navy-200 bg-white px-3 py-2 text-sm font-bold text-navy-800 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600 sm:w-auto lg:hidden"
    >
        Jump to filters &amp; results
        <ArrowDown className="h-4 w-4 shrink-0" aria-hidden="true"/>
    </button>;
}
