import { describe, expect, it } from 'vitest';
import { DEMO_DATA_NOTICE } from '@/config/constants';
import { DEMO_REVIEW_TEMPLATES } from '@/config/demo-reviews';
import { COLLEGE_SEEDS } from '@/db/seeds/data/college.data';
import { SCHOLARSHIP_SEEDS } from '@/db/seeds/data/finance.data';
import { slugify } from '@/lib/utils';
import { isLegacyDemoReview, isOriginalDemoScholarship, exactScholarshipEligibility, hasGeneratedScholarshipWindow, computeCatalogCounts } from '../../../scripts/cleanup-demo-followup';

describe('legacy demonstration review cleanup', () => {
    const seed = COLLEGE_SEEDS[0]!;
    const template = DEMO_REVIEW_TEMPLATES[0]!;
    const review = {
        collegeName: seed.name, collegeSlug: slugify(`${seed.name} ${seed.citySlug}`),
        authorName: template.authorName, title: template.title, reviewText: template.text,
        pros: template.pros, cons: template.cons, isAnonymous: false, verificationStatus: 'email_verified',
        ratings: {
            overall: template.rating, placement: Math.min(5, template.rating - 0.1),
            faculty: Math.min(5, template.rating + 0.2), infrastructure: Math.min(5, template.rating - 0.2),
            campusLife: Math.min(5, template.rating + 0.1), valueForMoney: Math.min(5, template.rating),
        },
    };
    it('recognises the historical seed marked email_verified without an email', () => {
        expect(isLegacyDemoReview(review)).toBe(true);
        expect(isLegacyDemoReview({ ...review, verificationStatus: 'unverified' })).toBe(true);
    });
    it('protects real submissions and any altered template or real college', () => {
        expect(isLegacyDemoReview({ ...review, email: 'real@example.org' })).toBe(false);
        expect(isLegacyDemoReview({ ...review, user: 'actual-account' })).toBe(false);
        expect(isLegacyDemoReview({ ...review, verificationStatus: 'document_verified' })).toBe(false);
        expect(isLegacyDemoReview({ ...review, reviewText: 'independently submitted review' })).toBe(false);
        expect(isLegacyDemoReview({ ...review, collegeSlug: 'actual-institution' })).toBe(false);
        expect(isLegacyDemoReview({ ...review, ratings: { ...review.ratings, placement: 3 } })).toBe(false);
    });
});

describe('scholarship placeholder fixture cleanup', () => {
    const seed = SCHOLARSHIP_SEEDS[0]!;
    const row = {
        ...seed, applicationUrl: 'https://example.org/apply',
        detailsHtml: `<p>${seed.name} is offered by ${seed.provider}. The benefit is provided as ${seed.benefitType.toLowerCase()}.</p><strong>${DEMO_DATA_NOTICE}</strong>`,
        eligibilityHtml: exactScholarshipEligibility(seed),
        description: `${seed.name} supports eligible students with ${seed.benefitType.toLowerCase()} assistance.`,
        targetCourses: [], faqs: [], targetStates: [],
        documentsRequired: ['Income certificate','Caste / category certificate (if applicable)','Latest marksheet','Admission proof','Bank account details'],
        applicationStart: new Date('2026-07-01T10:00:00Z'), applicationDeadline: new Date('2026-09-28T10:00:00Z'),
    };
    it('recognises source-identical fixture regardless of mutable timestamp anchors', () => {
        expect(isOriginalDemoScholarship(row,new Map())).toBe(true);
        expect(isOriginalDemoScholarship({ ...row, updatedAt:new Date('2026-12-01') },new Map())).toBe(true);
        expect(hasGeneratedScholarshipWindow(new Date('2026-11-01'),new Date('2027-01-28'))).toBe(true);
    });
    it('preserves amended values, eligibility, links, dates or documentary evidence', () => {
        expect(isOriginalDemoScholarship({ ...row, applicationUrl:'https://scholarships.gov.in/' },new Map())).toBe(false);
        expect(isOriginalDemoScholarship({ ...row, amountMax:seed.amountMax! + 1 },new Map())).toBe(false);
        expect(isOriginalDemoScholarship({ ...row, applicationDeadline:new Date('2026-09-29') },new Map())).toBe(false);
        expect(isOriginalDemoScholarship({ ...row, eligibilityHtml:'Official scheme requirements' },new Map())).toBe(false);
        expect(isOriginalDemoScholarship({ ...row, faqs:[{question:'Verified detail'}] },new Map())).toBe(false);
    });
});

describe('catalogue counts', () => {
    it('counts source relationships once per public college and excludes synthetic, drafted or deleted records', () => {
        const base = { status:'published', state:'s', city:'x', categories:['engineering','engineering'], courses:['btech','btech'], examsAccepted:['jee','jee'] };
        const counts = computeCatalogCounts([
            base, { ...base, city:'y' }, { ...base, dataSourceNote:DEMO_DATA_NOTICE },
            { ...base, isDeleted:true }, { ...base, status:'draft' },
        ], [{ status:'published', category:'engineering' }, {status:'draft', category:'engineering'}, {status:'published',isDeleted:true,category:'engineering'}]);
        expect(counts.states.get('s')).toBe(2);
        expect(counts.cities.get('x')).toBe(1);
        expect(counts.cities.get('y')).toBe(1);
        expect(counts.categories.get('engineering')).toBe(2);
        expect(counts.courses.get('btech')).toBe(2);
        expect(counts.exams.get('jee')).toBe(2);
        expect(counts.categoryCourses.get('engineering')).toBe(1);
    });
});
