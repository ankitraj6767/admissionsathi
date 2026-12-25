import { VERIFICATION_AUTHORITIES, VERIFICATION_CHECKLIST, type VerificationAuthority, type VerificationField, type VerificationMode } from '@/config/institution-verification';

export interface VerificationFilters {
    field: VerificationField | 'all';
    mode: VerificationMode | 'all';
}
export const DEFAULT_VERIFICATION_FILTERS: VerificationFilters = { field: 'all', mode: 'all' };

/** Select authorities to investigate, never determine applicability or approval. */
export function verificationAuthorities(filters: VerificationFilters, authorities: readonly VerificationAuthority[] = VERIFICATION_AUTHORITIES): VerificationAuthority[] {
    return authorities.filter((authority) => {
        if (filters.mode === 'campus' && authority.distanceOnly) return false;
        return filters.field === 'all' || authority.fields === 'all' || authority.fields.includes(filters.field);
    });
}
export function toggleVerificationStep(current: readonly string[], id: string): string[] {
    const allowed: Set<string> = new Set(VERIFICATION_CHECKLIST.map((step) => step.id));
    const clean = [...new Set(current.filter((value) => allowed.has(value)))];
    if (!allowed.has(id)) return clean;
    return clean.includes(id) ? clean.filter((value) => value !== id) : [...clean, id];
}
