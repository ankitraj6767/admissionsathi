import { describe, expect, it, vi } from 'vitest';
import { EXCLUDE_DEMO_COUNSELLORS } from '@/config/demo-counsellors';
const reads = vi.hoisted(() => ({ find: vi.fn(), aggregate: vi.fn() }));
vi.mock('@/db/repositories/base.repository', () => ({ findLean: reads.find, aggregateLean: reads.aggregate }));

import {
    HOME_CATEGORY_FIELDS, HOME_COUNSELLOR_FIELDS, HOME_SCHOLARSHIP_FIELDS,
    listHomeCategoryCards, listHomeCounsellorCards, listSelectedHomeCounsellors, listHomeScholarshipCards,
} from '@/db/repositories/home-card.repository';

describe('homepage read projections', () => {
    it('never reads private counsellor fields or soft-deleted profiles into the homepage cache', async () => {
        reads.aggregate.mockResolvedValue([]);
        reads.find.mockResolvedValue([]);
        await listHomeCounsellorCards(4);
        const pipeline = reads.aggregate.mock.calls[0][1];
        expect(pipeline[0]).toEqual({ $match: { status: 'active', isDeleted: { $ne: true }, ...EXCLUDE_DEMO_COUNSELLORS } });
        expect(pipeline[2]).toEqual({ $sort: { homeFeatured: -1, displayOrder: 1, 'rating.average': -1 } });
        expect(pipeline[3]).toEqual({ $limit: 4 });
        expect(pipeline[4]).toEqual({ $project: HOME_COUNSELLOR_FIELDS });
        expect(HOME_COUNSELLOR_FIELDS).toMatchObject({_id:0,status:1,isDeleted:1,isAcceptingLeads:1,sessionModes:1,freeSessionMinutes:1});
        for (const privateField of ['email', 'phone', 'meetingLinkTemplate', 'availability', 'user', 'activeLeadCount']) {
            expect(HOME_COUNSELLOR_FIELDS).not.toHaveProperty(privateField);
        }
        await listSelectedHomeCounsellors(['counsellor']);
        expect(reads.find.mock.calls[0][1]).toMatchObject({ slug: { $in: ['counsellor'] }, isDeleted: { $ne: true }, ...EXCLUDE_DEMO_COUNSELLORS });
        expect(reads.find.mock.calls[0][2].projection).toEqual(HOME_COUNSELLOR_FIELDS);
    });

    it('retains public tile fields and source-verification-sensitive fields while excluding unnecessary data', async () => {
        reads.find.mockResolvedValue([]);
        await listHomeCategoryCards({ featuredOnly: true, slugs: ['engineering'], limit: 6 });
        expect(reads.find.mock.calls[0][1]).toEqual({ status: 'active', isFeatured: true, slug: { $in: ['engineering'] } });
        expect(reads.find.mock.calls[0][2].projection).toEqual(HOME_CATEGORY_FIELDS);
        expect(HOME_CATEGORY_FIELDS).not.toHaveProperty('seo');
        await listHomeScholarshipCards(3, new Date('2026-12-26T00:00:00Z'));
        expect(reads.find.mock.calls[1][1]).toMatchObject({ status: 'published', isFeatured: true, $or: expect.any(Array) });
        expect(reads.find.mock.calls[1][2].projection).toEqual(HOME_SCHOLARSHIP_FIELDS);
        for (const required of ['applicationUrl','applicationStart','applicationDeadline','amountMin','amountMax','amountNote','description','detailsHtml','eligibilityHtml']) {
            expect(HOME_SCHOLARSHIP_FIELDS).toHaveProperty(required, 1);
        }
        expect(HOME_SCHOLARSHIP_FIELDS).not.toHaveProperty('documentsRequired');
        expect(HOME_SCHOLARSHIP_FIELDS).not.toHaveProperty('faqs');
    });
});
