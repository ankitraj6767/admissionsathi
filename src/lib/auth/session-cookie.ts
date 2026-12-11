// Auth.js v5 uses the secure prefix on HTTPS and can split a session across
// numbered cookies. Only the cookie names are inspected here.
const sessionCookie = /(?:^|;)\s*(?:__Secure-)?authjs\.session-token(?:\.\d+)?\s*=/;

export function hasSessionCookie(cookie: string | null): boolean {
    return cookie !== null && sessionCookie.test(cookie);
}
