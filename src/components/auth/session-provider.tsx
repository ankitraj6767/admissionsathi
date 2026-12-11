'use client';

import { SessionProvider } from 'next-auth/react';

/** Resolve sessions in the browser only when the request carried a session cookie. */
export function AuthSessionProvider({ children, hasSessionCookie }: {
    children: React.ReactNode;
    hasSessionCookie: boolean;
}) {
    return <SessionProvider session={hasSessionCookie ? undefined : null}>{children}</SessionProvider>;
}
