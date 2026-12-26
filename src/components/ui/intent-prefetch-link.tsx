'use client';

import { useEffect, useRef, useState, type ComponentProps } from 'react';
import Link from 'next/link';

type Props = Omit<ComponentProps<typeof Link>, 'prefetch' | 'href' | 'unstable_dynamicOnHover'> & { href: string; intentEnabled?: boolean };
const HOVER_INTENT_MS = 120;

function permitsSpeculation() {
    const connection = (navigator as Navigator & {
        connection?: { saveData?: boolean; effectiveType?: string };
    }).connection;
    return !connection?.saveData && !['slow-2g', '2g'].includes(connection?.effectiveType ?? '');
}

/**
 * Enable Next's AUTO prefetch only after a deliberate catalogue-link intent.
 * No router context or per-card eager network request is needed. Static pages
 * are warmed in the native router cache; dynamic pages only warm their shell.
 */
export function IntentPrefetchLink({
    href,
    intentEnabled = true,
    onMouseEnter,
    onMouseLeave,
    onFocus,
    onBlur,
    onTouchStart,
    ...props
}: Props) {
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [intentHref, setIntentHref] = useState<string | null>(null);
    // Keep the same anchor when a persistent section rail becomes current,
    // but never re-arm it automatically on leaving that section later.
    if (!intentEnabled && intentHref !== null) setIntentHref(null);
    const clear = () => {
        if (timer.current !== null) clearTimeout(timer.current);
        timer.current = null;
    };
    useEffect(() => () => {
        if (timer.current !== null) clearTimeout(timer.current);
    }, [href, intentEnabled]);

    const enable = () => {
        clear();
        if (intentEnabled && permitsSpeculation()) setIntentHref(href);
    };

    return (
        <Link
            {...props}
            href={href}
            prefetch={intentEnabled && intentHref === href ? 'auto' : false}
            onMouseEnter={(event) => {
                onMouseEnter?.(event);
                if (intentEnabled && !event.defaultPrevented && intentHref !== href && permitsSpeculation()) {
                    clear();
                    timer.current = setTimeout(enable, HOVER_INTENT_MS);
                }
            }}
            onMouseLeave={(event) => {
                clear();
                onMouseLeave?.(event);
            }}
            onFocus={(event) => {
                onFocus?.(event);
                if (!event.defaultPrevented) enable();
            }}
            onBlur={(event) => {
                clear();
                onBlur?.(event);
            }}
            onTouchStart={(event) => {
                onTouchStart?.(event);
                if (!event.defaultPrevented) enable();
            }}
        />
    );
}
