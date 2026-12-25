import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { User } from '@/db/models/user.model';
import { SavedItem, LoanCalculation, Comparison, Notification } from '@/db/models/system.model';
import { PredictionSession } from '@/db/models/predictor.model';
import { Lead } from '@/db/models/lead.model';
import { CounsellingBooking } from '@/db/models/counselling.model';
import { Review } from '@/db/models/content.model';
import { buildAccountExport } from '@/services/account-export.service';

describe('strict owner account snapshot with real ephemeral Mongo', () => {
    it('includes own records, excludes other same-email/guest rows and hidden/private mixed fields', async () => {
        const email = 'owner@example.invalid';
        const owner = await User.create({ name: 'Owner', email, passwordHash: 'PRIVATE_HASH', roles: ['student'], status: 'active' });
        const other = new Types.ObjectId();
        const entity = new Types.ObjectId();
        await SavedItem.create([
            { user: owner._id, entityType: 'college', entityId: entity, entityName: 'My saved', entitySlug: 'my-college', note: 'My private note' },
            { user: other, entityType: 'college', entityId: entity, entityName: 'FOREIGN_SAVED', entitySlug: 'foreign' },
        ]);
        await Lead.create([
            { user: owner._id, reference: 'MY-LEAD', name: 'Owner', email, phone: '9876543210', phoneNormalized: '9876543210', source: 'counselling_page' },
            { user: other, reference: 'FOREIGN-LEAD', name: 'Foreign', email, phone: '9876543210', phoneNormalized: '9876543210', source: 'counselling_page' },
            { reference: 'GUEST-LEAD', name: 'Guest', email, phone: '9876543210', phoneNormalized: '9876543210', source: 'counselling_page' },
        ]);
        await CounsellingBooking.create([
            { user: owner._id, reference: 'MY-BOOKING', studentName: 'Owner', phone: '9876543210', email, status: 'requested', internalNotes: 'PRIVATE_STAFF', studentSummary: 'PRIVATE_SUMMARY', meetingLink: 'PRIVATE_MEETING' },
            { user: other, reference: 'FOREIGN-BOOKING', studentName: 'Other', phone: '9876543210', email, status: 'requested' },
        ]);
        await PredictionSession.create([
            { user: owner._id, predictor: entity, predictorSlug: 'my-predictor', resultCount: 40, inputs: { metricValue: 0, category: 'General', anonymousId: 'PRIVATE_ANON', guestProof: 'PRIVATE_PROOF', nested: { token: 'PRIVATE_NESTED' } },
                results: Array.from({ length: 30 }, (_, i) => ({ collegeName: 'College ' + i, collegeSlug: 'my-college', band: 'moderate', previousClosing: 1000 + i, token: 'PRIVATE_RESULT_TOKEN' })) },
            { user: other, predictor: entity, predictorSlug: 'foreign-predictor', resultCount: 1, results: [{ collegeName: 'FOREIGN_PREDICTION' }] },
        ]);
        await LoanCalculation.create([{ user: owner._id, loanAmount: 100000, interestRate: 0, tenureMonths: 12, emi: 0, totalInterest: 0, totalRepayment: 100000 }, { user: other, loanAmount: 99999, interestRate: 1, tenureMonths: 12, emi: 0, totalInterest: 0, totalRepayment: 99999 }]);
        await Review.create({ user: owner._id, college: entity, collegeName: 'College', collegeSlug: 'my-college', authorName: 'Owner', title: 'My review', reviewText: 'This is a review of my own recorded experience at the institution.', ratings: { overall: 4, placement: 4, faculty: 4, infrastructure: 4, campusLife: 4, valueForMoney: 4 }, moderationNote: 'PRIVATE_MODERATION', ipHash: 'PRIVATE_IP' });
        await Comparison.create({ user: owner._id, shareId: 'PRIVATE_SHARE_ID', title: 'My comparison', collegeSlugs: ['my-college'], colleges: [entity] });
        await Notification.create([
            { user: owner._id, event: 'booking.requested', audience: 'user', channel: 'in_app', state: 'sent', title: 'PUBLIC_TITLE_NOT_EXPORTED', body: 'PRIVATE_BODY', payload: { to: 'PRIVATE_DESTINATION' } },
            { user: owner._id, event: 'lead.new_internal', audience: 'staff', channel: 'in_app', state: 'sent', title: 'PRIVATE_STAFF_ALERT', body: 'Private staff copy' },
            { user: owner._id, event: 'account.password_reset', audience: 'user', channel: 'email', state: 'queued', title: 'Private external', body: 'PRIVATE_RESET_LINK' },
        ]);
        const output = await buildAccountExport(String(owner._id));
        const data = JSON.parse(output.json);
        expect(data.savedItems.map((r: { entityName: string }) => r.entityName)).toEqual(['My saved']);
        expect(data.enquiries.map((r: { reference: string }) => r.reference)).toEqual(['MY-LEAD']);
        expect(data.counsellingBookings.map((r: { reference: string }) => r.reference)).toEqual(['MY-BOOKING']);
        expect(data.predictionRuns[0]).toMatchObject({ predictorSlug: 'my-predictor', storedResultRows: 30, includedResultRows: 25, moreStoredResultRows: true, inputs: { metricValue: 0 } });
        expect(data.loanCalculations).toHaveLength(1);
        expect(data.reviews).toHaveLength(1);
        expect(data.comparisons).toHaveLength(1);
        expect(data.inAppNotificationHistory).toHaveLength(1);
        expect(output.partial).toBe(true);
        for (const forbidden of ['PRIVATE_', 'FOREIGN_', 'FOREIGN-LEAD', 'FOREIGN-BOOKING', 'GUEST-LEAD', 'foreign-predictor', 'PUBLIC_TITLE_NOT_EXPORTED']) expect(output.json).not.toContain(forbidden);
        expect(await User.countDocuments()).toBe(1);
        expect(await SavedItem.countDocuments()).toBe(2);
    });
    it('refuses export after account suspension even when owned records remain', async () => {
        const owner = await User.create({ name: 'Owner', email: 'owner@example.invalid', status: 'suspended', roles: ['student'] });
        await expect(buildAccountExport(String(owner._id))).rejects.toThrow('Private account export could not be completed');
    });
});
