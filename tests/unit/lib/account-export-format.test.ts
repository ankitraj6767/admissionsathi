import { describe, expect, it } from 'vitest';
import { ACCOUNT_EXPORT_LIMITS, type AccountExportSection } from '@/lib/account-export-limits';
import { formatOwnerAccountExport } from '@/lib/account-export-format';

const sectionNames = Object.keys(ACCOUNT_EXPORT_LIMITS) as AccountExportSection[];
function fixture() {
    const sections = Object.fromEntries(sectionNames.map(name => [name, [] as Record<string, unknown>[]])) as Record<AccountExportSection, Record<string, unknown>[]>;
    const account = {
        name: 'My Student', email: 'owner@example.invalid', phone: '9876543210',
        emailVerified: new Date('2026-12-20T00:00:00Z'), roles: ['student'],
        passwordHash: 'LEAK_PASSWORD', credentialVersion: 12, passwordReset: { tokenHash: 'LEAK_RESET' }, emailVerification: { tokenHash: 'LEAK_MAILBOX' },
        profile: { currentQualification: 'Class 12', passingYear: 2026, state: '507f1f77bcf86cd799439011', hidden: 'LEAK_PROFILE' },
        notificationPreferences: { channels: ['email'], examAlerts: true, marketing: false, hidden: 'LEAK_PREFS' },
        consent: { marketingOptIn: false, dataProcessing: true, ipHash: 'LEAK_IP' },
        image: 'LEAK_PRIVATE_IMAGE',
    };
    sections.savedItems.push({ _id: 'LEAK_SAVED_ID', user: 'LEAK_OWNER_ID', entityType: 'college', entityName: 'My saved college', entitySlug: 'college-one', note: 'My personal note' });
    sections.enquiries.push({ reference: 'AS-OWN', message: 'Check course', source: 'loan_enquiry', status: 'closed', ownerWithdrawnAt: new Date('2026-12-25T00:00:00Z'), lostReason: 'LEAK_STAFF_REASON', assignedTo: 'LEAK_STAFF_ID', consent: { given: true, ipHash: 'LEAK_CONSENT_HASH' } });
    sections.counsellingBookings.push({ reference: 'BK-OWN', studentName: 'Owner', status: 'requested', counsellorName: 'Counsellor', meetingLink: 'LEAK_MEETING', studentSummary: 'LEAK_SUMMARY', internalNotes: 'LEAK_INTERNAL', cancellationReason: 'LEAK_CANCEL', idempotencyKey: 'LEAK_IDEMPOTENCY', feedback: { rating: 4, comment: 'Useful', hidden: 'LEAK_FEEDBACK' } });
    sections.predictionRuns.push({ predictorSlug: 'jee-main', datasetVersion: 3, datasetYear: 2025, metricKind: 'rank', resultCount: 100, storedResultRows: 60, leadCaptureKey: 'LEAK_CAPTURE', guestProofHash: 'LEAK_GUEST', inputs: { metricValue: 0, category: 'General', guestProof: 'LEAK_PROOF', anonymousId: 'LEAK_ANONYMOUS', nested: { password: 'LEAK_NESTED' } }, results: [{ collegeName: 'College', collegeSlug: 'college-one', previousClosing: 1000, expectedClosing: 1200, band: 'moderate', college: 'LEAK_COLLEGE_ID', token: 'LEAK_RESULT_TOKEN' }] });
    sections.loanCalculations.push({ loanAmount: 100000, interestRate: 0, emi: 0, provider: 'LEAK_PROVIDER_ID', anonymousId: 'LEAK_LOAN_ANON' });
    sections.reviews.push({ collegeName: 'College', reviewText: 'My review', isAnonymous: true, ratings: { overall: 4, placement: 0, secret: 'LEAK_RATING' }, moderationNote: 'LEAK_MODERATION', ipHash: 'LEAK_REVIEW_IP', email: 'LEAK_REVIEW_EMAIL' });
    sections.comparisons.push({ collegeSlugs: ['college-one', 'college-two'], title: 'My comparison', shareExpiresAt: new Date('2026-12-30T00:00:00Z'), shareRevokedAt: new Date('2026-12-26T00:00:00Z'), shareId: 'LEAK_SHARE', guestRevocationHash: 'LEAK_GUEST_REVOCATION', user: 'LEAK_COMPARISON_OWNER' });
    sections.inAppNotificationHistory.push({ event: 'booking.requested', title: 'LEAK_NOTICE_TITLE', actionUrl: 'LEAK_NOTICE_URL', body: 'LEAK_NOTICE_BODY', payload: { to: 'LEAK_NOTICE_PAYLOAD' } });
    return { account, sections };
}
describe('private account export projection', () => {
    it('includes all supported own records while excluding raw IDs, internal operational fields and nested secrets', () => {
        const output = formatOwnerAccountExport(fixture(), new Date('2026-12-26T00:00:00Z'));
        const data = JSON.parse(output.json);
        expect(data.account).toMatchObject({ name: 'My Student', email: 'owner@example.invalid', profile: { currentQualification: 'Class 12' }, notificationPreferences: { channels: ['email'], marketing: false } });
        expect(data.savedItems[0]).toMatchObject({ privateNote: 'My personal note', publicSlug: 'college-one' });
        expect(data.enquiries[0]).toMatchObject({ reference: 'AS-OWN', submittedMessage: 'Check course', status: 'closed', ownerWithdrawnAt: '2026-12-25T00:00:00.000Z', consent: { given: true } });
        expect(data.counsellingBookings[0]).toMatchObject({ reference: 'BK-OWN', feedback: { rating: 4, comment: 'Useful' } });
        expect(data.predictionRuns[0]).toMatchObject({ inputs: { metricValue: 0, category: 'General' }, datasetVersion: 3, datasetYear: 2025, metricKind: 'rank', resultCountAtRun: 100, storedResultRows: 60, includedResultRows: 1, moreStoredResultRows: true });
        expect(data.predictionRuns[0].results[0]).toMatchObject({ collegeName: 'College', previousClosing: 1000, band: 'moderate' });
        expect(data.loanCalculations[0]).toMatchObject({ loanAmount: 100000, interestRate: 0, emi: 0 });
        expect(data.reviews[0]).toMatchObject({ reviewText: 'My review', ratings: { overall: 4 } });
        expect(data.reviews[0].ratings.placement).toBeUndefined();
        expect(data.comparisons[0]).toEqual({ title: 'My comparison', publicCollegeSlugs: ['college-one', 'college-two'], recordedShareExpiryAt: '2026-12-30T00:00:00.000Z', recordedShareRevokedAt: '2026-12-26T00:00:00.000Z' });
        expect(data.inAppNotificationHistory[0]).toEqual({ event: 'booking.requested' });
        expect(output.json).not.toContain('LEAK_');
        expect(output.partial).toBe(true);
        expect(data.omissionsAndLimits.join(' ')).toContain('assistant transcripts');
    });
    it('does not infer or export malformed historical dataset year or metric kind', () => {
        const f = fixture();
        f.sections.predictionRuns.push({ predictorSlug: 'legacy', datasetVersion: 2, datasetYear: '2025', metricKind: 'unknown' });
        f.sections.predictionRuns.push({ predictorSlug: 'legacy-two', datasetVersion: 1 });
        const data = JSON.parse(formatOwnerAccountExport(f).json);
        for (const row of data.predictionRuns.slice(1)) {
            expect(row).not.toHaveProperty('datasetYear');
            expect(row).not.toHaveProperty('metricKind');
        }
    });
    it('redacts recognizable credential URLs in own submitted text and discloses capped legacy text', () => {
        const f = fixture();
        f.sections.savedItems[0].note = 'My note https://example.invalid/reset-password#token=RAW_RESET_PROOF and Bearer RAW_AUTH_BEARER';
        f.sections.enquiries[0].message = 'https://example.invalid?guestProof=RAW_GUEST_PROOF&keep=okay';
        const data = formatOwnerAccountExport(f);
        for (const secret of ['RAW_RESET_PROOF','RAW_AUTH_BEARER','RAW_GUEST_PROOF']) expect(data.json).not.toContain(secret);
        expect(data.json).toContain('[redacted]');
        expect(JSON.parse(data.json).omissionsAndLimits.join(' ')).toContain('recognizable credential');
    });
    it('keeps legacy share dates absent and redacts pasted modern comparison capabilities from own text', () => {
        const f = fixture();
        const token = 'c1_' + 'x'.repeat(43), proof = 'r1_' + 'y'.repeat(43), digest = 'sha256_' + 'a'.repeat(64);
        f.sections.comparisons.push({ title: `https://example.com?share=${token} ${proof} ${digest}`, shareExpiresAt:'bad', shareRevokedAt:null });
        const output = formatOwnerAccountExport(f);
        const row = JSON.parse(output.json).comparisons[1];
        expect(row).not.toHaveProperty('recordedShareExpiryAt');
        expect(row).not.toHaveProperty('recordedShareRevokedAt');
        for (const secret of [token,proof,digest]) expect(output.json).not.toContain(secret);
    });
    it('reports record limits, byte-budget truncation, nested prediction limits and profile reference limits separately', () => {
        const f = fixture();
        f.sections.savedItems = Array.from({ length: 501 }, (_, i) => ({ entityType: 'college', entityName: 'College ' + i }));
        f.sections.reviews = Array.from({ length: 60 }, (_, i) => ({ title: 'Review ' + i, reviewText: '😀'.repeat(4000), pros: '😀'.repeat(700), cons: '😀'.repeat(700) }));
        Object.assign(f.account.profile, { interestedCourses: Array(51).fill('507f1f77bcf86cd799439011') });
        const result = formatOwnerAccountExport(f);
        const data = JSON.parse(result.json);
        expect(result.sections.savedItems).toMatchObject({ included: 500, recordLimit: 500, moreRecords: true, sizeLimited: false });
        expect(result.sections.reviews.moreRecords).toBe(true);
        expect(result.sections.reviews.sizeLimited).toBe(true);
        expect(data.savedItems[0].entityName).toBe('College 0');
        expect(data.savedItems.at(-1).entityName).toBe('College 499');
        expect(data.exportCoverage.profileReferenceLimit.moreInterestedCourseReferences).toBe(true);
        expect(data.account.profile.interestedCourseCatalogueReferences).toHaveLength(50);
        expect(Buffer.byteLength(result.json)).toBeLessThan(2_000_000);
    });
    it('keeps truly empty loaded sections explicit and does not fabricate defaults from missing records', () => {
        const empty = formatOwnerAccountExport({ account: { name: 'Owner' }, sections: { savedItems: [], enquiries: [], counsellingBookings: [], predictionRuns: [], loanCalculations: [], reviews: [], comparisons: [], inAppNotificationHistory: [] } });
        const json = JSON.parse(empty.json);
        expect(empty.partial).toBe(false);
        expect(json.account.notificationPreferences).toEqual({});
        expect(json.account.consent).toEqual({});
        for (const name of sectionNames) expect(json[name]).toEqual([]);
    });
});
