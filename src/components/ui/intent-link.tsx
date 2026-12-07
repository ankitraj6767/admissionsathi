'use client';

import type { ComponentProps } from 'react';
import Link from 'next/link';

/**
 * Public links navigate normally on activation. Keep speculative fetches off:
 * these destinations render on demand, so hovering a link can start a server
 * render even if the visitor never opens it.
 */
export function IntentLink(props: Omit<ComponentProps<typeof Link>, 'prefetch'>) {
    return <Link {...props} prefetch={false} />;
}
