'use client';

import Link, { useLinkStatus } from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, type ComponentProps } from 'react';
import { Loader2 } from 'lucide-react';

const INTENT_DELAY_MS = 140;
const ADMIN_ROUTE = /^\/admin(?:\/[a-z0-9-]+)*$/;

type AdminRouteLinkProps = Omit<ComponentProps<typeof Link>, 'href' | 'prefetch' | 'legacyBehavior' | 'unstable_dynamicOnHover'> & { href: string };

/**
 * Only the fixed, permission-filtered admin navigation uses this component.
 * Do not prefetch on mount (the sidebar can expose dozens of dynamic routes).
 * Sustained pointer/keyboard intent asks Next for its default AUTO / partial
 * prefetch; never request a full dynamic prefetch of private records. All
 * target pages still perform their own fresh server-side permission checks.
 */
export function AdminRouteLink({ href, children, onMouseEnter, onMouseLeave, onFocus, onBlur, onClick, ...props }: AdminRouteLinkProps) {
    const router = useRouter();
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const cancel = () => {
        if (timer.current !== null) clearTimeout(timer.current);
        timer.current = null;
    };
    useEffect(() => () => {
        if (timer.current !== null) clearTimeout(timer.current);
    }, [href]);
    const schedule = () => {
        cancel();
        if (!ADMIN_ROUTE.test(href) || props['aria-current'] || props.target === '_blank') return;
        const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
        if (connection?.saveData || connection?.effectiveType === 'slow-2g' || connection?.effectiveType === '2g') return;
        timer.current = setTimeout(() => {
            timer.current = null;
            // next/navigation defaults to AUTO; omit FULL deliberately.
            router.prefetch(href);
        }, INTENT_DELAY_MS);
    };
    return <Link
        {...props}
        href={href}
        prefetch={false}
        onMouseEnter={(event) => { onMouseEnter?.(event); if (!event.defaultPrevented) schedule(); }}
        onMouseLeave={(event) => { cancel(); onMouseLeave?.(event); }}
        onFocus={(event) => { onFocus?.(event); if (!event.defaultPrevented) schedule(); }}
        onBlur={(event) => { cancel(); onBlur?.(event); }}
        onClick={(event) => { cancel(); onClick?.(event); }}
    >
        {children}
        <AdminLinkPending />
    </Link>;
}

function AdminLinkPending() {
    const { pending } = useLinkStatus();
    return pending ? <span role="status" className="inline-flex shrink-0 items-center">
        <Loader2 className="h-3.5 w-3.5 motion-safe:animate-spin" aria-hidden />
        <span className="sr-only">Opening admin page</span>
    </span> : null;
}
