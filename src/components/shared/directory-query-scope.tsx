'use client';

import { createContext, useContext, useOptimistic, useTransition, type ReactNode } from 'react';
import { directoryHref } from '@/lib/directory-query';

type DirectoryQueryScopeValue = {
    basePath: string;
    optimisticQuery: string | null;
    pending: boolean;
    navigate: (params: URLSearchParams, push: (href: string) => void) => void;
};
const DirectoryQueryContext = createContext<DirectoryQueryScopeValue | null>(null);

/**
 * Share only the in-flight directory query between the filter and sort
 * controls on a single listing. The URL resumes authority when navigation
 * settles. No module-level pending state, persistence or result caching.
 *
 * Keep useSearchParams inside the existing control Suspense boundaries:
 * the shared provider must not opt the static listing shell into CSR.
 */
export function DirectoryQueryScope({ basePath, children }: { basePath: string; children: ReactNode }) {
    const [pending, startTransition] = useTransition();
    const [optimisticQuery, setOptimisticQuery] = useOptimistic<string | null>(null);
    function navigate(params: URLSearchParams, push: (href: string) => void) {
        const next = new URLSearchParams(params);
        next.delete('page');
        startTransition(() => {
            setOptimisticQuery(next.toString());
            push(directoryHref(basePath, next));
        });
    }
    return <DirectoryQueryContext.Provider value={{ basePath, optimisticQuery, pending, navigate }}>
        {children}
    </DirectoryQueryContext.Provider>;
}

/** No scope (or an unrelated base path): preserve the existing local behavior. */
export function useDirectoryQueryScope(basePath: string) {
    const context = useContext(DirectoryQueryContext);
    return context?.basePath === basePath ? context : null;
}
