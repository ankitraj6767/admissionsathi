import type { NextAuthConfig } from 'next-auth';
import { logger } from '@/lib/logger';

/** Never pass Auth.js errors/cause/stack or debug metadata (which can include raw request bodies). */
export const safeAuthLogger: NonNullable<NextAuthConfig['logger']> = {
    error(error) {
        const type = 'type' in error ? error.type : error.name;
        logger.error('auth.provider_error', { errorType: typeof type === 'string' && /^[a-zA-Z0-9_]{1,80}$/.test(type) ? type : 'UnknownAuthError' });
    },
    warn(code) {
        logger.warn('auth.provider_warning', { code: /^[a-zA-Z0-9_-]{1,80}$/.test(code) ? code : 'unknown' });
    },
    debug() { /* Auth.js callback metadata may include passwords and OAuth credentials. */ },
};
