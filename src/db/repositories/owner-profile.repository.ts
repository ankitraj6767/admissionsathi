import 'server-only';
import { connectToDatabase } from '@/db/connect';
import { User, type UserDoc } from '@/db/models/user.model';
import { State, City } from '@/db/models/geo.model';
import { notSelfClosedAccountFilter } from '@/lib/auth/closed-account-query';

export type OwnerProfileRecord = Pick<UserDoc, 'name' | 'phone' | 'phoneVerified' | 'email' | 'emailVerified'> & {
    profile: Pick<UserDoc['profile'], 'state' | 'city' | 'currentQualification' | 'passingYear' | 'gender' | 'category'>;
    notificationPreferences?: Partial<UserDoc['notificationPreferences']>;
    consent?: Pick<UserDoc['consent'], 'marketingOptIn'>;
};
const editableFields = ['state', 'city', 'currentQualification', 'passingYear', 'gender', 'category'] as const;
const ownerFilter = (id: string) => ({ _id: id, status: 'active', isDeleted: { $ne: true }, ...notSelfClosedAccountFilter() });

/** Strict, current, minimal owner snapshot. Never returns stored credential
 * fields, recovery proofs, staff-only data or an invented empty profile. */
export async function readOwnerProfile(id: string): Promise<OwnerProfileRecord | null> {
    try {
        await connectToDatabase();
        return await User.findOne(ownerFilter(id), {
            _id: 0, name: 1, phone: 1, phoneVerified: 1, email: 1, emailVerified: 1,
            'profile.state': 1, 'profile.city': 1, 'profile.currentQualification': 1,
            'profile.passingYear': 1, 'profile.gender': 1, 'profile.category': 1,
            notificationPreferences: 1, 'consent.marketingOptIn': 1,
        }).maxTimeMS(4000).lean<OwnerProfileRecord>().exec();
    } catch { throw new Error('Current account profile could not be loaded.'); }
}

/** Exact active geographic identity; changed city must belong to the selected
 * state. Missing legacy geography is preserved only if not edited. */
export async function activeProfileState(id: string): Promise<boolean> {
    try {
        await connectToDatabase();
        return Boolean(await State.exists({ _id: id, status: 'active', isDeleted: { $ne: true } }).maxTimeMS(4000).exec());
    } catch { throw new Error('Profile geography could not be verified.'); }
}
export async function activeProfileCity(id: string, state: string): Promise<boolean> {
    try {
        await connectToDatabase();
        return Boolean(await City.exists({ _id: id, state, status: 'active', isDeleted: { $ne: true } }).maxTimeMS(4000).exec());
    } catch { throw new Error('Profile geography could not be verified.'); }
}

/** Compare-and-set exact editable fields on the current live owner. Profile
 * fields and contact verification update atomically in one document write. */
export async function updateOwnerProfile(id: string, previous: OwnerProfileRecord, set: Record<string, unknown>, unset: Record<string, 1>): Promise<boolean> {
    try {
        await connectToDatabase();
        const stored = previous.profile ?? {};
        const guards = Object.fromEntries(editableFields.map(field => [`profile.${field}`, stored[field] ?? null]));
        const result = await User.updateOne({
            ...ownerFilter(id), name: previous.name, phone: previous.phone ?? null, ...guards,
        }, {
            $set: { ...set, updatedBy: id },
            ...(Object.keys(unset).length ? { $unset: unset } : {}),
        }, { runValidators: true }).exec();
        return result.matchedCount === 1;
    } catch { throw new Error('Profile change could not be confirmed.'); }
}
