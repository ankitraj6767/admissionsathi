import 'server-only';
import { connectToDatabase } from '@/db/connect';
import { NewsletterSubscription, type NewsletterSubscriptionDoc } from '@/db/models/newsletter.model';
import { SiteSetting } from '@/db/models/site.model';
import { NEWSLETTER_RETRY_COOLDOWN_MS, NEWSLETTER_CONSENT_VERSION, prepareNewsletterPending } from '@/lib/newsletter-capabilities';

export async function newsletterEnabledForCollection(): Promise<boolean> {
    await connectToDatabase();
    // Do not interpret a missing flag/read error as consent to enable collection.
    const setting = await SiteSetting.findOne({ key: 'features.newsletterEnabled', isPublic: true, isSecret: false })
        .select('value').lean<{ value: unknown }>().exec();
    return setting?.value === true || setting?.value === 'true';
}

/** Atomic subscription + confirmation outbox, no cross-collection gap. */
export async function reserveNewsletterOptIn(email: string, secret: string, now = new Date()): Promise<string | null> {
    await connectToDatabase();
    const { _id, ...pending } = prepareNewsletterPending(email, secret, now);
    try {
        const result = await NewsletterSubscription.updateOne({
            _id,
            $or: [
                { status: 'pending', confirmationExpiresAt: { $lte: now } },
                { status: 'pending', confirmationDelivery: { $in: ['failed', 'cancelled'] }, requestedAt: { $lte: new Date(now.getTime() - NEWSLETTER_RETRY_COOLDOWN_MS) } },
                { status: 'unsubscribed', unsubscribedAt: { $lte: new Date(now.getTime() - NEWSLETTER_RETRY_COOLDOWN_MS) } },
            ],
        }, {
            $set: {
                ...pending, email, status: 'pending', consentGiven: true,
                consentVersion: NEWSLETTER_CONSENT_VERSION, confirmationDelivery: 'queued',
            },
            $unset: { confirmationAcceptedAt: 1, confirmationProviderId: 1 },
            $setOnInsert: { _id, retainsConsentHistory: false },
        }, { upsert: true, runValidators: true }).exec();
        return result.upsertedCount > 0 || result.modifiedCount > 0 ? _id : null;
    } catch (error) {
        // Active subscription or racing request, including while a pending link
        // remains usable. Do not disclose the existence of the address.
        if ((error as { code?: number }).code !== 11000) throw error;
        return null;
    }
}

export async function confirmNewsletterHash(hash: string, now = new Date()): Promise<void> {
    await connectToDatabase();
    await NewsletterSubscription.updateOne({
        status: 'pending', consentGiven: true, confirmationTokenHash: hash,
        confirmationExpiresAt: { $gt: now },
    }, {
        $set: { status: 'confirmed', confirmedAt: now, retainsConsentHistory: true },
        $unset: { confirmationTokenHash: 1, confirmationExpiresAt: 1, pendingCleanupAt: 1 },
    }).exec();
}

export async function unsubscribeNewsletterHash(hash: string, now = new Date()): Promise<void> {
    await connectToDatabase();
    await NewsletterSubscription.updateOne({
        status: { $in: ['pending', 'confirmed'] }, unsubscribeTokenHash: hash,
    }, {
        $set: { status: 'unsubscribed', consentGiven: false, unsubscribedAt: now, retainsConsentHistory: true },
        $unset: { confirmationTokenHash: 1, confirmationExpiresAt: 1, pendingCleanupAt: 1, unsubscribeTokenHash: 1 },
    }).exec();
}

type Claim = Pick<NewsletterSubscriptionDoc, '_id' | 'generation'>;
export async function claimNewsletterConfirmation(now = new Date(), id?: string): Promise<Claim | null> {
    await connectToDatabase();
    const row = await NewsletterSubscription.findOneAndUpdate({
        ...(id ? { _id: id } : {}),
        status: 'pending', consentGiven: true, confirmationDelivery: 'queued',
        confirmationExpiresAt: { $gt: now },
    }, { $set: { confirmationDelivery: 'processing' } },
    { new: true, sort: { requestedAt: 1, _id: 1 } })
        .select('_id +generation').lean<Claim>().exec();
    return row;
}

export async function findClaimedNewsletterConfirmation(claim: Claim, now = new Date()) {
    await connectToDatabase();
    return NewsletterSubscription.findOne({
        _id: claim._id, generation: claim.generation, status: 'pending', consentGiven: true,
        confirmationDelivery: 'processing', confirmationExpiresAt: { $gt: now },
    }).select('+email +generation +confirmationTokenHash +unsubscribeTokenHash').lean<NewsletterSubscriptionDoc>().exec();
}

export async function finishNewsletterConfirmation(claim: Claim, outcome: 'accepted' | 'failed' | 'cancelled', providerId?: string): Promise<void> {
    await connectToDatabase();
    await NewsletterSubscription.updateOne({
        _id: claim._id, generation: claim.generation, confirmationDelivery: 'processing',
    }, { $set: {
        confirmationDelivery: outcome,
        ...(outcome === 'accepted' ? { confirmationAcceptedAt: new Date(), confirmationProviderId: providerId } : {}),
    } }).exec();
}
