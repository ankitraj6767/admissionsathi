import { normalizeComparisonSlugs } from '@/lib/college-comparison';

/** DNS HTTPS origin only, without credentials, explicit port, path, query,
 * fragment, encoded/alternate host syntax, IP or local-only names. Syntax is
 * not ownership verification: deployers must confirm the host serves this app. */
export function publicArtifactOrigin(value: unknown): string | null {
    if (typeof value !== 'string') return null;
    const match = /^https:\/\/([a-z0-9.-]+)\/?$/i.exec(value.trim());
    if (!match) return null;
    const host = match[1].toLowerCase();
    if (host.length > 253 || !host.includes('.') || /\.(?:local|localhost|internal|invalid|test|example|onion|lan|home|corp)$/.test(host)) return null;
    const labels = host.split('.');
    if (labels.some(label => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))
        || !/[a-z]/.test(labels[labels.length - 1])) return null;
    try {
        const parsed = new URL(`https://${host}`);
        return parsed.hostname === host ? parsed.origin : null;
    } catch { return null; }
}

/** A direct share contains only exact public slugs on the current browser
 * origin. Never inherit its query, path, hash or an expiring share token. */
export function publicComparisonShareUrl(browserOrigin: string, slugs: unknown): string | null {
    const origin = publicArtifactOrigin(browserOrigin);
    const selection = normalizeComparisonSlugs(slugs);
    if (!origin || !selection.length) return null;
    return origin + '/compare-colleges?colleges=' + selection.map(encodeURIComponent).join(',');
}
