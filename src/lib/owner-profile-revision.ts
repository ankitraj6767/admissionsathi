import 'server-only';
import { createHash } from 'node:crypto';
import type { OwnerProfileRecord } from '@/db/repositories/owner-profile.repository';

/** Opaque optimistic revision of editable values, not an authorization token.
 * No credential, contact verification proof, other account ID or staff data. */
export function ownerProfileRevision(record: OwnerProfileRecord): string {
    const profile = record.profile ?? {};
    return createHash('sha256').update(JSON.stringify([
        record.name ?? '', record.phone ?? null, profile.state ? String(profile.state) : null,
        profile.city ? String(profile.city) : null, profile.currentQualification ?? null, profile.passingYear ?? null,
        profile.gender ?? null, profile.category ?? null,
    ])).digest('hex');
}
