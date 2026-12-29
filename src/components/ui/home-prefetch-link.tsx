'use client';

import { useSyncExternalStore, type ComponentProps } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { permitsPublicSpeculation, subscribePublicPrefetchNetwork, serverSpeculationDisabled } from '@/lib/public-prefetch-network';

type Props = Omit<ComponentProps<typeof Link>, 'prefetch' | 'unstable_dynamicOnHover' | 'href'> & { href: string };

/** Keep native AUTO prefetch for the bounded browse routes on ordinary
 * connections. Do not eagerly transfer additional route segments when the
 * visitor explicitly saves data or is on a slow 2G network. On home, avoid
 * warming the exact currently-open home route. Never intercept a click.
 */
export function ViewportPrefetchLink({ href, ...props }: Props) {
    const allowed = useSyncExternalStore(subscribePublicPrefetchNetwork, permitsPublicSpeculation, serverSpeculationDisabled);
    return <Link {...props} href={href} prefetch={allowed ? 'auto' : false} />;
}

/** Home is the only pathname-based exception, as before. */
export function HomePrefetchLink(props: Omit<Props, 'href'>) {
    const pathname = usePathname();
    const allowed = useSyncExternalStore(subscribePublicPrefetchNetwork, permitsPublicSpeculation, serverSpeculationDisabled);
    return <Link {...props} href="/" prefetch={allowed && pathname && pathname !== '/' ? 'auto' : false} />;
}
