import { safeCatalogueEvidenceUrl } from '@/lib/catalogue-quality';

export function validPublicEvidenceUrl(value: unknown): boolean {
    const safe = safeCatalogueEvidenceUrl(value);
    if (!safe) return false;
    const parsed = new URL(safe);
    const sensitiveKey = /^(?:token|access[_-]?token|auth|authorization|api[_-]?key|password|secret|signature|session(?:[_-]?id)?|sid|credential|x-amz-.*)$/i;
    const fragmentParams = new URLSearchParams(parsed.hash.slice(1));
    for (const key of [...parsed.searchParams.keys(), ...fragmentParams.keys()]) {
        if (sensitiveKey.test(key)) return false;
    }
    return true;
}
