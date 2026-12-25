import 'server-only';
import { Schema, type Model } from 'mongoose';
import { registerModel } from './shared/base';

/** A temporary identity or moderation lease. Hashed keys only; no contact
 * details or reviewer names. TTL is housekeeping, not the authorization check. */
export interface ReviewSubmissionGuardDoc {
    _id: string;
    leaseId: string;
    expiresAt: Date;
}
const schema = new Schema<ReviewSubmissionGuardDoc>({
    _id: { type: String, required: true },
    leaseId: { type: String, required: true },
    expiresAt: { type: Date, required: true },
}, { versionKey: false, timestamps: false });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, name: 'review_guard_expiry' });

export const ReviewSubmissionGuard = registerModel<ReviewSubmissionGuardDoc, Model<ReviewSubmissionGuardDoc>>('ReviewSubmissionGuard', schema);
