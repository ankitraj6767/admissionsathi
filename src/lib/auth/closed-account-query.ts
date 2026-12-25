import 'server-only';
import type { FilterQuery } from 'mongoose';
import type { UserDoc } from '@/db/models/user.model';

/** Mongo counterpart of the exact closure identity check. Null/missing marker
 * remains compatible with ordinary legacy accounts; compare the synthetic
 * mailbox to this same row's ID, never an unrelated deleted.invalid address. */
export function notSelfClosedAccountFilter(): FilterQuery<UserDoc> {
    return {
        selfClosedAt: null,
        $expr: {
            $ne: [
                { $toLower: { $convert: { input: '$email', to: 'string', onError: '', onNull: '' } } },
                { $concat: ['deleted-', { $toLower: { $toString: '$_id' } }, '@deleted.invalid'] },
            ],
        },
    };
}
