import { describe, expect, it } from 'vitest';
import { CollegeCourse } from '@/db/models/college.model';
import { ExamDate } from '@/db/models/exam.model';
import { Scholarship } from '@/db/models/finance.model';
import { getSourceFreshness } from '@/services/admin/source-freshness.service';

const actor = { roles: ['content_editor'], permissions: ['college.read', 'exam.read', 'scholarship.manage'] };
const now = new Date('2026-12-25T20:00:00Z'); // 26 December IST.
describe('source freshness Mongo projection', () => {
    it('uses actual retrieval values, excludes past dated events and shows safe evidence while omitting raw notes', async () => {
        await CollegeCourse.collection.insertMany([
            { collegeName: 'College A', courseName: 'Programme A', status: 'active', updatedAt: now, provenance: {
                programmeSourceUrl: 'https://official.edu/programme', admissionsUrl: 'https://official.edu/admissions', retrievedOn: '2026-11-01', evidenceNote: 'do-not-return-note',
            }, feeEvidence: [{ sourceUrl: 'https://official.edu/fee.pdf', retrievedOn: '2025-12-25', academicCycle: '2025-26', historical: true, fees: [{ amount: 12345 }] }] },
            { collegeName: 'College B', courseName: 'Programme B', status: 'active', updatedAt: now },
            { collegeName: 'Inactive', courseName: 'Inactive', status: 'inactive' },
        ]);
        await ExamDate.collection.insertMany([
            { examShortName: 'Exam', event: 'Historical event', status: 'active', startDate: new Date('2026-12-25T00:00:00Z'), sourceRetrievedAt: now },
            { examShortName: 'Exam', event: 'Upcoming event', status: 'active', startDate: new Date('2026-12-27T00:00:00Z'), sourceRetrievedAt: new Date('2026-11-01'), sourceUrl: 'https://official.edu/calendar' },
            { examShortName: 'Exam', event: 'Pending event date', status: 'active', isTentative: true },
        ]);
        await Scholarship.collection.insertMany([
            { name: 'Past scheme', slug: 'past-freshness-test', provider: 'Provider', status: 'published', applicationDeadline: new Date('2026-12-25T00:00:00Z') },
            { name: 'Future scheme', slug: 'future-freshness-test', provider: 'Provider', status: 'published', applicationDeadline: new Date('2026-12-29T00:00:00Z'), sourceUrl: 'https://official.edu/scheme?token=secret' },
            { name: 'Unknown deadline', slug: 'unknown-freshness-test', provider: 'Provider', status: 'published' },
        ]);
        const base = { filter: 'all' as const, page: 1, q: '' };
        const programmes = await getSourceFreshness(actor, { ...base, family: 'programmes' }, now);
        expect(programmes?.inspected).toBe(2);
        expect(programmes?.counts.undated).toBe(1);
        expect(programmes?.rows.find(row => row.title.includes('Programme A'))?.links[0].href).toBe('https://official.edu/programme');
        expect(JSON.stringify(programmes)).not.toContain('do-not-return-note');
        const fees = await getSourceFreshness(actor, { ...base, family: 'fees' }, now);
        expect(fees?.rows.find(row => row.title.includes('Programme A'))?.schedules?.[0]).toMatchObject({ historical: true, hasFacts: true, cycle: '2025-26', date: { state: 'overdue' } });
        expect(JSON.stringify(fees)).not.toContain('12345');
        const exams = await getSourceFreshness(actor, { ...base, family: 'exam-dates' }, now);
        expect(exams?.inspected).toBe(2);
        expect(exams?.rows.some(row => row.title.includes('Historical event'))).toBe(false);
        expect(exams?.counts).toMatchObject({ overdue: 1, undated: 1 });
        const scholarships = await getSourceFreshness(actor, { ...base, family: 'scholarships' }, now);
        expect(scholarships?.inspected).toBe(2);
        expect(JSON.stringify(scholarships)).not.toContain('secret');
    });
});
