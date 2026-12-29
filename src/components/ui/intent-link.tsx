import type { ComponentProps } from 'react';
import Link from 'next/link';
import { publicPrefetchMode } from '@/lib/public-link-prefetch';
import { IntentPrefetchLink } from './intent-prefetch-link';
import { HomePrefetchLink, ViewportPrefetchLink } from './home-prefetch-link';

/**
 * Keep public navigation responsive without eagerly rendering every link in
 * a catalogue, querying private routes, or changing normal click semantics.
 * The bounded browse routes prefetch automatically; other reviewed catalogue
 * routes opt in on real intent. All remaining destinations retain no prefetch.
 */
export function IntentLink(props: Omit<ComponentProps<typeof Link>, 'prefetch' | 'unstable_dynamicOnHover'>) {
    const { href, target, download, as, legacyBehavior } = props;
    // The visible href can differ from the resolved route. Fail closed on
    // aliases, downloads, new tabs and legacy anchor event forwarding.
    const mode = target && target !== '_self' || download !== undefined || as || legacyBehavior
        ? 'none'
        : publicPrefetchMode(href);
    if (mode === 'viewport' && href === '/') {
        const { href: _href, ...homeProps } = props;
        return <HomePrefetchLink {...homeProps} />;
    }
    if (mode === 'viewport' && typeof href === 'string') {
        return <ViewportPrefetchLink {...props} href={href} />;
    }
    if (mode === 'intent' && typeof href === 'string') {
        return <IntentPrefetchLink key={href} {...props} href={href} />;
    }
    return <Link {...props} prefetch={false} />;
}
