'use client';

import type { ComponentProps } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

type Props = Omit<ComponentProps<typeof Link>, 'prefetch' | 'unstable_dynamicOnHover' | 'href'>;

/** The canonical home link is visible in the persistent header. Prefetching
 * home while already on home duplicates route segments and can compete with
 * the user's next destination. Only suppress that exact self-prefetch. Home
 * remains a native AUTO-prefetched Next Link from every other known route.
 * No click, focus, keyboard, scroll, or navigation behavior is overridden. */
export function HomePrefetchLink(props: Props) {
    const pathname = usePathname();
    return <Link {...props} href="/" prefetch={pathname && pathname !== '/' ? 'auto' : false} />;
}
