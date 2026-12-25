import { describe, expect, it } from 'vitest';
import { SOURCE_FAMILIES, classifyFreshness, filterFreshnessRows, indiaDayStart, parseFreshnessQuery, reviewDate } from '@/lib/admin/source-freshness';

const now = new Date('2026-12-25T20:00:00Z'); // 26 December in India.
const family = (key: string) => SOURCE_FAMILIES.find(item => item.key === key)!;
const raw = { _id: 'one', title: 'Source record', status: 'published' };

describe('source freshness classification', () => {
    it('uses recorded retrieval dates, exact calendar dates and India-day intervals', () => {
        expect(indiaDayStart(now)).toEqual(new Date('2026-12-25T18:30:00Z'));
        expect(reviewDate(undefined, 30, now)).toEqual({ state: 'unknown' });
        expect(reviewDate('2026-02-30', 30, now)).toEqual({ state: 'invalid' });
        expect(reviewDate('2024-02-29', 30, now).state).toBe('overdue');
        expect(reviewDate('2026-12-27', 30, now)).toEqual({ state: 'future', day: '2026-12-27' });
        expect(reviewDate(new Date('2026-11-26T00:00:00Z'), 30, now)).toEqual({ state: 'recent', day: '2026-11-26', ageDays: 30 });
        expect(reviewDate('2026-11-25', 30, now)).toEqual({ state: 'overdue', day: '2026-11-25', ageDays: 31 });
    });

    it('does not label missing source as verified, hide historical context, or return credentials/private query links', () => {
        const row = classifyFreshness(family('rankings'), {
            ...raw, context: 'Engineering · 2025', retrieval: '2025-12-25', notePresent: false,
            sources: [{ label: 'Ranking source', value: 'https://www.nirfindia.org/Rankings/2025/EngineeringRanking.html?token=secret' }],
        }, now);
        expect(row).toMatchObject({ overdue: true, undated: false, context: 'Engineering · 2025', links: [{ label: 'Ranking source' }] });
        expect(row.gaps).toEqual(expect.arrayContaining(['Editorial recheck interval exceeded (365 days)', 'Ranking source missing or unsafe', 'Source note not recorded']));
        expect(JSON.stringify(row)).not.toContain('secret');
        const lender = classifyFreshness(family('lenders'), { ...raw, retrieval: '2026-12-20', notePresent: true, sourceScope: 'identity-only',
            sources: [{ label: 'Issuer', value: 'https://bank.edu/loans?application_id=private' }] }, now);
        expect(lender.links).toEqual([{ label: 'Issuer' }]);
        expect(JSON.stringify(lender)).not.toContain('private');
    });

    it('preserves historical fee schedules and handles incomplete or truncated evidence without inventing amounts', () => {
        const row = classifyFreshness(family('fees'), { ...raw, scheduleCount: 22, schedules: [
            { retrievedOn: '2025-12-25', source: 'https://institute.edu/fees.pdf', cycle: '2025-26', historical: true, hasFacts: true },
            { retrievedOn: '2026-12-20', source: 'https://example.org/demo', cycle: 'unknown', historical: true, hasFacts: false },
        ] }, now);
        expect(row.overdue).toBe(true);
        expect(row.undated).toBe(false);
        expect(row.schedules).toEqual([
            expect.objectContaining({ cycle: '2025-26', historical: true, source: { label: 'Recorded fee schedule', href: 'https://institute.edu/fees.pdf' } }),
            expect.objectContaining({ historical: true, hasFacts: false, source: { label: 'Recorded fee schedule' } }),
        ]);
        expect(row.gaps).toEqual(expect.arrayContaining(['Only explicitly historical fee schedules in inspected rows', 'More schedules exist than inspected; review source file separately']));
        expect(JSON.stringify(row)).not.toContain('amount');
        expect(filterFreshnessRows([row], 'overdue')).toHaveLength(1);
    });

    it('uses recorded event date in IST, does not call absence closed and permits safe exact issuer links', () => {
        const programme = classifyFreshness(family('programmes'), { ...raw, retrieval: '2026-12-25', notePresent: true, admissionKnown: false,
            sources: [{ label: 'Programme', value: 'https://institute.edu/programmes' }] }, now);
        expect(programme.context).toContain('Admission state unknown');
        expect(programme.links[0].href).toBe('https://institute.edu/programmes');
        expect(programme.gaps).toContain('Admission state unknown');
        const exam = classifyFreshness(family('exam-dates'), { ...raw, eventDate: new Date('2026-12-25T20:00:00Z'), retrieval: '2026-12-25', notePresent: true }, now);
        expect(exam.context).toContain('2026-12-26');
    });

    it('clamps search/pagination and only selects authorized families', () => {
        const allowed = [family('programmes')];
        expect(parseFreshnessQuery({ family: 'lenders', q: 'x'.repeat(200), page: '999', filter: 'bogus' }, allowed)).toEqual({ family: 'programmes', q: 'x'.repeat(80), page: 30, filter: 'review' });
        expect(parseFreshnessQuery({}, [])).toBeNull();
    });
});
