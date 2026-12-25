import { describe, expect, it } from 'vitest';
import { NewsletterSubscription } from '@/db/models/newsletter.model';
import { Lead } from '@/db/models/lead.model';
import {
    claimNewsletterConfirmation, confirmNewsletterHash, findClaimedNewsletterConfirmation,
    finishNewsletterConfirmation, reserveNewsletterOptIn, unsubscribeNewsletterHash,
} from '@/db/repositories/newsletter.repository';
import { deriveNewsletterCapability, hashNewsletterCapability, NEWSLETTER_RETRY_COOLDOWN_MS } from '@/lib/newsletter-capabilities';

const secret = 'newsletter-integration-synthetic-Fixture-abc0123456789';
const email = 'student@example.invalid';
async function privateRow(id: string) {
    return NewsletterSubscription.findById(id).select('+email +generation +confirmationTokenHash +unsubscribeTokenHash').lean().exec();
}
describe('newsletter persistence and atomic confirmation claims (ephemeral Mongo only)', () => {
    it('collects one pending record for parallel same-address requests and never enrolls legacy CRM leads', async () => {
        await Lead.create({ reference: 'LEGACY-NEWS', name: 'Legacy guest', email, phone: '0000000000', phoneNormalized: '0000000000', source: 'newsletter', consent: { given: true } });
        const results = await Promise.all([reserveNewsletterOptIn(email, secret), reserveNewsletterOptIn(email, secret)]);
        expect(results.filter(Boolean)).toHaveLength(1);
        const id = results.find(Boolean)!;
        const publicProjection = await NewsletterSubscription.findById(id).lean();
        expect(publicProjection?.status).toBe('pending');
        expect(publicProjection).not.toHaveProperty('email');
        expect(publicProjection).not.toHaveProperty('generation');
        expect(publicProjection).not.toHaveProperty('confirmationTokenHash');
        expect(await NewsletterSubscription.countDocuments({ status: 'confirmed' })).toBe(0);
        expect(await Lead.countDocuments({ source: 'newsletter' })).toBe(1);
        const claims = await Promise.all([claimNewsletterConfirmation(new Date(), id), claimNewsletterConfirmation(new Date(), id)]);
        expect(claims.filter(Boolean)).toHaveLength(1);
        const claim = claims.find(Boolean)!;
        expect((await findClaimedNewsletterConfirmation(claim))?.email).toBe(email);
        await finishNewsletterConfirmation(claim, 'accepted', 'fake-provider-id');
        expect((await privateRow(id))?.status).toBe('pending');
    });
    it('requires valid non-expired purpose-specific hash, supports unsubscribe, and denies old capabilities after re-enrollment', async () => {
        const now = new Date();
        const id = (await reserveNewsletterOptIn(email, secret, now))!;
        const pending = (await privateRow(id))!;
        const confirm = deriveNewsletterCapability(secret, id, pending.generation, 'confirm');
        const optout = deriveNewsletterCapability(secret, id, pending.generation, 'unsubscribe');
        await confirmNewsletterHash(hashNewsletterCapability(optout));
        expect((await privateRow(id))?.status).toBe('pending');
        await confirmNewsletterHash(hashNewsletterCapability(confirm), new Date(now.getTime() + 4 * NEWSLETTER_RETRY_COOLDOWN_MS));
        expect((await privateRow(id))?.status).toBe('pending');
        await confirmNewsletterHash(hashNewsletterCapability(confirm), now);
        expect((await privateRow(id))?.status).toBe('confirmed');
        expect(await reserveNewsletterOptIn(email, secret, now)).toBeNull();
        await unsubscribeNewsletterHash(hashNewsletterCapability(optout), now);
        expect((await privateRow(id))?.status).toBe('unsubscribed');
        expect((await privateRow(id))?.consentGiven).toBe(false);
        expect((await privateRow(id))?.retainsConsentHistory).toBe(true);
        expect(await reserveNewsletterOptIn(email, secret, now)).toBeNull();
        expect(await reserveNewsletterOptIn(email, secret, new Date(now.getTime() + 2 * NEWSLETTER_RETRY_COOLDOWN_MS))).toBe(id);
        await confirmNewsletterHash(hashNewsletterCapability(confirm), now);
        await unsubscribeNewsletterHash(hashNewsletterCapability(optout), now);
        expect((await privateRow(id))?.status).toBe('pending');
        expect((await privateRow(id))?.retainsConsentHistory).toBe(true);
    });
    it('revokes queued confirmation dispatch when unsubscribe wins before send', async () => {
        const id = (await reserveNewsletterOptIn(email, secret))!;
        const claim = (await claimNewsletterConfirmation(new Date(), id))!;
        const pending = (await privateRow(id))!;
        const token = deriveNewsletterCapability(secret, id, pending.generation, 'unsubscribe');
        await unsubscribeNewsletterHash(hashNewsletterCapability(token));
        expect(await findClaimedNewsletterConfirmation(claim)).toBeNull();
        await finishNewsletterConfirmation(claim, 'cancelled');
        expect((await privateRow(id))?.status).toBe('unsubscribed');
        expect(await claimNewsletterConfirmation(new Date(), id)).toBeNull();
    });
});
