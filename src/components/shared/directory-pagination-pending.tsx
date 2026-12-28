'use client';

import type { MouseEvent, ReactNode } from 'react';
import { useDirectoryQueryScope } from './directory-query-scope';

/** The page window belongs to the committed result, not an optimistic filter.
 * Preserve its real server-rendered links, but never let a normal click on the
 * old page window replace a newer in-flight query. Modified clicks retain the
 * native committed destination (e.g. open the currently visible page in a tab).
 */
export function DirectoryPaginationPending({ basePath, children }: { basePath: string; children: ReactNode }) {
    const pending = useDirectoryQueryScope(basePath)?.pending ?? false;

    function guard(event: MouseEvent<HTMLDivElement>) {
        if (!pending || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        if (!(event.target instanceof Element) || !event.target.closest('a[href]')) return;
        event.preventDefault();
        event.stopPropagation();
    }

    return <>
        {pending ? <p role="status" className="mt-3 rounded-lg bg-navy-50 px-3 py-2 text-sm font-semibold text-navy-800">Updating results. Page links will be ready when the new results arrive.</p> : null}
        <div aria-busy={pending || undefined} onClickCapture={guard} className={pending ? '[&_a]:cursor-wait [&_a]:opacity-60' : undefined}>{children}</div>
    </>;
}
