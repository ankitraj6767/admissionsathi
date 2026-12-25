import { describe, expect, it } from 'vitest';
import examManifest from '../../../data/verified/exams-2027-official.json';
import examSupplement from '../../../data/verified/exam-calendar-supplement-2027.json';
import scholarshipManifest from '../../../data/verified/scholarships-2026-27-official.json';
import { loadAdmissionCalendarData } from '@/lib/admission-calendar-data';
import { parseAdmissionDate } from '@/lib/admission-calendar';

describe('verified static source calendar', () => {
    const data = loadAdmissionCalendarData();
    it('includes exactly the dated entries in the existing reviewed manifests, not unsourced DB or personal planner data', () => {
        const allExams = [...examManifest.exams, ...examSupplement.exams];
        const examCount = allExams.reduce((count, exam) => count + exam.events.length, 0);
        expect(data.events.filter((event) => event.kind === 'exam')).toHaveLength(examCount);
        expect(data.events.filter((event) => event.kind === 'scholarship')).toHaveLength(scholarshipManifest.schemes.length);
        expect(data.examCycles).toHaveLength(allExams.length);
        expect(new Set(data.events.map((event) => event.id)).size).toBe(data.events.length);
        expect(data.events.every((event) => event.sourceUrl.startsWith('https://') && event.portalUrl.startsWith('https://'))).toBe(true);
        expect(data.examReviewDate).toBe(examManifest.verifiedOn);
        expect(data.scholarshipReviewDate).toBe(scholarshipManifest.retrievedOn);
        for (const exam of examManifest.exams.filter((exam) => !exam.events.length)) {
            expect(data.events.some((event) => event.id.startsWith(`exam-${exam.slug}-`))).toBe(false);
        }
    });

    it('retains the issuer tentative flags, exact exam-time precision and date-only scholarship deadlines', () => {
        expect(data.events.find((event) => event.id === 'exam-bitsat-form')).toMatchObject({ tentative: true, start: '2026-12-28' });
        expect(data.events.find((event) => event.id === 'exam-xat-exam')).toMatchObject({
            start: '2027-01-03T14:00:00+05:30', end: '2027-01-03T17:00:00+05:30', tentative: false,
        });
        expect(data.events.filter((event) => event.kind === 'scholarship').every((event) =>
            parseAdmissionDate(event.start)?.precision === 'date' && parseAdmissionDate(event.end)?.precision === 'date')).toBe(true);
        expect(data.examCycles.find((cycle) => cycle.subject === 'NEET UG')).toMatchObject({ datedCount: 0 });
        expect(data.events.find(event=>event.id==='exam-ailet-invited-counselling-deadline')).toMatchObject({
            start:'2026-12-28',tentative:false,note:expect.stringContaining('Only candidates invited'),
        });
        expect(data.events.find(event=>event.id==='exam-cuet-pg-registration')).toMatchObject({
            start:'2026-12-21',end:'2027-01-11T23:50:00+05:30',tentative:true,
        });
        expect(data.events.find(event=>event.id==='exam-cuet-pg-exam-start')).not.toHaveProperty('end');
        expect(data.events.find(event=>event.id==='exam-cuet-pg-registration')).not.toHaveProperty('detailHref');
    });
});
