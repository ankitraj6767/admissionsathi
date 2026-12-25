import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { College, CollegeCourse, Ranking } from '@/db/models/college.model';
import { ExamDate } from '@/db/models/exam.model';
import { Scholarship } from '@/db/models/finance.model';
import { DEMO_DATA_NOTICE } from '@/config/constants';
import { DEMO_COLLEGE_SLUGS } from '@/config/demo-catalog';
import { getCatalogueInventory } from '@/services/admin/catalogue-inventory.service';

const reader = { roles: ['content_editor'], permissions: ['college.read', 'exam.read', 'scholarship.manage'] };
const now = new Date('2026-12-25T12:00:00Z');
const past = new Date('2026-11-01T00:00:00Z');

describe('catalogue inventory Mongo aggregation', () => {
    it('counts exact signals, historical rows and incomplete sources without exposing raw material', async () => {
        const source = 'https://www.nirfindia.org/Rankings/2025/EngineeringRanking.html';
        // Raw inserts intentionally exercise legacy documents which predate provenance validation.
        await College.collection.insertMany([
            { name: 'Original sample', slug: DEMO_COLLEGE_SLUGS[0], status: 'published', dataSourceNote: DEMO_DATA_NOTICE },
            { name: 'Curated replacement', slug: DEMO_COLLEGE_SLUGS[1], status: 'published', cityName: 'Delhi', stateName: 'Delhi',
                dataSourceNote: 'Source: ' + source, contact: { website: 'https://institute.edu', email: 'do-not-return@example.invalid' } },
            { name: 'Deleted', slug: 'deleted', status: 'published', isDeleted: true },
            { name: 'Archived', slug: 'archived', status: 'archived' },
        ]);
        await CollegeCourse.collection.insertMany([
            { _id: new Types.ObjectId(), collegeName: 'Legacy college', courseName: 'Programme A', status: 'active', annualFee: 0, admissionOpen: false },
            { _id: new Types.ObjectId(), collegeName: 'Sourced college', courseName: 'Programme B', status: 'active',
                provenance: { programmeSourceUrl: 'https://institute.edu/programme', admissionsUrl: 'https://institute.edu/admissions', retrievedOn: '2026-11-01' },
                feeEvidence: [{ sourceUrl: 'https://institute.edu/fees', retrievedOn: '2026-11-01', academicCycle: '2025-26', fees: [{ amount: 1000 }] }] },
            { collegeName: 'Inactive', courseName: 'Programme C', status: 'inactive' },
        ]);
        await Ranking.collection.insertMany([
            { collegeName: 'Legacy college', publisher: 'NIRF (demonstration data)', categoryName: 'Engineering', status: 'active', rank: 50 },
            { collegeName: 'Sourced college', publisher: 'NIRF', status: 'active', rank: 1, sourceUrl: source,
                sourceRetrievedAt: past, sourceNote: 'Reported category ranking' },
        ]);
        await ExamDate.collection.insertMany([
            { examShortName: 'Exam', event: 'Tentative', isTentative: true, status: 'active' },
            { examShortName: 'Exam', event: 'Historical', status: 'active', sourceUrl: 'https://exam.edu/calendar', sourceRetrievedAt: past,
                sourceNote: 'Official archived calendar', startDate: past },
        ]);
        await Scholarship.collection.insertMany([
            { name: 'Sample scholarship', provider: 'Demonstration provider', slug: 'sample-scholarship', status: 'published', detailsHtml: DEMO_DATA_NOTICE, applicationUrl: 'https://example.org/apply' },
            { name: 'Draft scholarship', provider: 'Provider', slug: 'draft-scholarship', status: 'draft' },
        ]);

        const rows = await getCatalogueInventory(reader, now);
        const section = (key: string) => {
            const item = rows.find(row => row.key === key)?.report;
            expect(item).not.toBeNull();
            expect(item).toBeDefined();
            return item!;
        };
        const value = (key: string, flag: string) => section(key).gaps.find(gap => gap.key === flag)?.count;
        expect(section('institutions').total).toBe(2);
        expect(value('institutions', 'sampleMarked')).toBe(1);
        expect(section('institutions').needsReview).toBe(1);
        expect(section('programmes').total).toBe(2);
        expect(value('programmes', 'missingFeeEvidence')).toBe(1);
        expect(value('programmes', 'unqualifiedFee')).toBe(1);
        expect(value('programmes', 'unknownAdmission')).toBe(1);
        expect(value('rankings', 'sampleMarked')).toBe(1);
        expect(value('rankings', 'missingSource')).toBe(1);
        expect(section('exam-dates').total).toBe(2);
        expect(value('exam-dates', 'missingEventDate')).toBe(0);
        expect(value('scholarships', 'sampleMarked')).toBe(1);
        expect(section('scholarships').total).toBe(1);
        expect(JSON.stringify(rows)).not.toContain('do-not-return@example.invalid');
        expect(JSON.stringify(rows)).not.toContain(source);
    });
});
