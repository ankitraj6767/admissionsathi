'use client';

import type { MouseEvent } from 'react';
import { useRouter } from 'next/navigation';

/**
 * A directory can have dozens of simple anchors. Handle them at the container
 * so SSR and hydration need only one router subscription for the entire list.
 * Leave non-local URLs and native browser actions alone.
 */
export function useDirectoryNavigation() {
    const router = useRouter();
    return (event: MouseEvent<HTMLElement>) => {
        if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
            event.shiftKey || event.altKey || !(event.target instanceof Element)) return;
        const link = event.target.closest('a[href]');
        if (!(link instanceof HTMLAnchorElement) || link.target || link.hasAttribute('download')) return;
        const href = link.getAttribute('href');
        if (!href?.startsWith('/') || href.startsWith('//') || link.origin !== window.location.origin) return;
        event.preventDefault();
        router.push(href);
    };
}
