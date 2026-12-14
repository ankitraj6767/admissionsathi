'use client';

import { SessionProvider } from 'next-auth/react';

// Public HTML must be identical for every visitor. Auth.js resolves the
// viewer after hydration. Guest session reads are routed to static JSON.
export function AuthSessionProvider({ children }: { children: React.ReactNode }) {
    return <SessionProvider>{children}</SessionProvider>;
}
