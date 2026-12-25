import type { DefaultSession } from 'next-auth';

declare module 'next-auth' {
    interface Session {
        user: {
            id: string;
            credentialVersion?: number;
            roles: string[];
            permissions: string[];
        } & DefaultSession['user'];
    }

    interface User {
        credentialVersion?: number;
        roles?: string[];
        permissions?: string[];
    }
}

declare module 'next-auth/jwt' {
    interface JWT {
        uid?: string;
        credentialVersion?: number;
        roles?: string[];
        permissions?: string[];
    }
}
