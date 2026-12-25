/** Expose a recorded joining URL only for an actual scheduled-session status.
 * Historical demo fallback links, credentials and non-HTTPS schemes are never actionable.
 * A syntactically acceptable URL is not a verification of the meeting itself.
 */
export function safeRecordedMeetingLink(status: string, link?: string | null): string | undefined {
    if (status !== 'confirmed' && status !== 'rescheduled') return undefined;
    if (!link) return undefined;
    try {
        const url = new URL(link);
        const host = url.hostname.toLowerCase().replace(/\.$/, '');
        if (url.protocol !== 'https:' || url.username || url.password || !host.includes('.')
            || ['example.org', 'example.com', 'example.net', 'localhost', 'example', 'test', 'invalid', 'local']
                .some(domain => host === domain || host.endsWith(`.${domain}`))) return undefined;
        return url.href;
    } catch {
        return undefined;
    }
}
