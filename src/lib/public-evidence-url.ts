import { safeCatalogueEvidenceUrl } from '@/lib/catalogue-quality';

export function validPublicEvidenceUrl(value: unknown): boolean {
    if(typeof value!=='string'||/[\u0000-\u001F\u007F-\u009F\\]/.test(value))return false;
    const safe = safeCatalogueEvidenceUrl(value);
    if (!safe) return false;
    const parsed = new URL(safe);
    const sensitiveKey = /^(?:token|access[_-]?token|refresh[_-]?token|id[_-]?token|auth|authorization|api[_-]?key|password|secret|client[_-]?secret|signature|sig|session(?:[_-]?id)?|sid|credential|x-amz-.*|x-goog-.*)$/i;
    const fragment = parsed.hash.slice(1);
    const fragments = new Set([fragment]);
    try { fragments.add(decodeURIComponent(fragment)); } catch { /* already inspect raw fragment */ }
    const fragmentQueries = [...fragments].flatMap(part => [part, ...(part.includes('?') ? [part.slice(part.indexOf('?')+1)] : [])]);
    for (const key of [...parsed.searchParams.keys(), ...fragmentQueries.flatMap(query => [...new URLSearchParams(query).keys()])]) {
        if (sensitiveKey.test(key.replace(/^[?#]+/, ''))) return false;
    }
    return true;
}
