import 'server-only';
import { Schema, type Model } from 'mongoose';
import { baseSchemaOptions, registerModel } from './shared/base';

export interface NewsletterSubscriptionDoc {
    _id: string;
    email: string;
    status: 'pending' | 'confirmed' | 'unsubscribed';
    consentGiven: boolean;
    consentVersion: string;
    retainsConsentHistory: boolean;
    generation: string;
    confirmationTokenHash?: string;
    unsubscribeTokenHash?: string;
    requestedAt: Date;
    confirmationExpiresAt?: Date;
    pendingCleanupAt?: Date;
    confirmedAt?: Date;
    unsubscribedAt?: Date;
    confirmationDelivery: 'queued' | 'processing' | 'accepted' | 'failed' | 'cancelled';
    confirmationAcceptedAt?: Date;
    confirmationProviderId?: string;
    createdAt: Date;
    updatedAt: Date;
}

// One record per normalized address, using MongoDB's built-in unique _id index.
// Private contact and capability material are inaccessible by default projections.
const schema = new Schema<NewsletterSubscriptionDoc>({
    _id: { type: String, required: true },
    email: { type: String, trim: true, lowercase: true, maxlength: 254, required: true, select: false },
    status: { type: String, enum: ['pending', 'confirmed', 'unsubscribed'], required: true },
    consentGiven: { type: Boolean, required: true },
    consentVersion: { type: String, required: true },
    retainsConsentHistory: { type: Boolean, default: false, required: true },
    generation: { type: String, required: true, select: false },
    confirmationTokenHash: { type: String, select: false },
    unsubscribeTokenHash: { type: String, select: false },
    requestedAt: { type: Date, required: true },
    confirmationExpiresAt: Date,
    pendingCleanupAt: Date,
    confirmedAt: Date,
    unsubscribedAt: Date,
    confirmationDelivery: { type: String, enum: ['queued', 'processing', 'accepted', 'failed', 'cancelled'], required: true },
    confirmationAcceptedAt: Date,
    confirmationProviderId: { type: String, select: false },
}, baseSchemaOptions);

schema.index({ confirmationTokenHash: 1 }, { unique: true, sparse: true });
schema.index({ unsubscribeTokenHash: 1 }, { unique: true, sparse: true });
schema.index({ status: 1, confirmationDelivery: 1, requestedAt: 1, confirmationExpiresAt: 1 });
// Only never-confirmed, expired pending requests are eligible for eventual cleanup.
schema.index({ pendingCleanupAt: 1 }, { expireAfterSeconds: 0, partialFilterExpression: { status: 'pending', retainsConsentHistory: false } });

export const NewsletterSubscription = registerModel<NewsletterSubscriptionDoc, Model<NewsletterSubscriptionDoc>>('NewsletterSubscription', schema);
