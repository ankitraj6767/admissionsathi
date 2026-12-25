import { describe, expect, it } from 'vitest';
import { validateSourceClaimMutation, validPublicEvidenceUrl, preserveOmittedSourceClaimFields } from '@/lib/admin/source-claims';

const now = new Date('2026-12-25T19:00:00Z'); // 26 December in India
const evidence = { sourceUrl: 'https://www.nirfindia.org/Rankings/2025/EngineeringRanking.html', sourceRetrievedAt: '2026-12-26', sourceNote: 'Official Engineering rank table, year 2025.' };
const ranking = { college: 'id', publisher: 'NIRF', rank: 10, year: 2025, categoryName: 'Engineering', status: 'active' };
const exam = { exam: 'id', event: 'Exam date', examYear: 2027, startDate: '2027-01-15', endDate: '2027-01-20', status: 'active' };
const scholarship = { name: 'Scholarship', provider: 'Authority', benefitType: 'Fixed Amount', amountMin: 100, amountMax: 200, applicationStart: '2026-12-01', applicationDeadline: '2027-01-01', status: 'published' };
const options = { now };

describe('editorial source gates', () => {
    it.each([['Ranking', ranking], ['ExamDate', exam], ['Scholarship', scholarship]] as const)('requires evidence to create public %s', (model, record) => {
        expect(() => validateSourceClaimMutation(model, null, record, options)).toThrow(/source URL/);
        expect(() => validateSourceClaimMutation(model, null, { ...record, ...evidence }, options)).not.toThrow();
    });
    it('allows legacy unrelated edits and disabling but not substantive changes or republishing', () => {
        expect(() => validateSourceClaimMutation('Ranking', ranking, { updatedBy: 'editor' }, options)).not.toThrow();
        expect(() => validateSourceClaimMutation('Ranking', ranking, { rank: 11 }, options)).toThrow(/source URL/);
        expect(() => validateSourceClaimMutation('Ranking', ranking, { status: 'inactive' }, options)).not.toThrow();
        expect(() => validateSourceClaimMutation('Ranking', { ...ranking, status: 'inactive' }, { status: 'active' }, options)).toThrow(/source URL/);
        expect(() => validateSourceClaimMutation('Scholarship', scholarship, { isFeatured: true }, options)).not.toThrow();
        expect(() => validateSourceClaimMutation('Scholarship', scholarship, { amountMax: 300 }, options)).toThrow(/source URL/);
        expect(() => validateSourceClaimMutation('Scholarship', scholarship, {}, { ...options, restore: true })).toThrow(/source URL/);
    });
    it('allows dates and claim changes once complete evidence is carried forward', () => {
        expect(() => validateSourceClaimMutation('ExamDate', { ...exam, ...evidence }, { startDate: '2027-01-16' }, options)).not.toThrow();
        expect(() => validateSourceClaimMutation('ExamDate', { ...exam, ...evidence }, { sourceUrl: undefined }, options)).toThrow(/source URL/);
    });
    it('validates structural date, rank and amount constraints', () => {
        expect(() => validateSourceClaimMutation('Ranking', null, { ...ranking, ...evidence, rank: 0.5 }, options)).toThrow(/positive integer/);
        expect(() => validateSourceClaimMutation('ExamDate', null, { ...exam, ...evidence, endDate: '2027-01-01' }, options)).toThrow(/out of order/);
        expect(() => validateSourceClaimMutation('ExamDate', null, { ...exam, ...evidence, startDate: undefined, endDate: undefined }, options)).toThrow(/tentative/);
        expect(() => validateSourceClaimMutation('ExamDate', null, { ...exam, ...evidence, startDate: undefined, endDate: undefined, isTentative: true }, options)).not.toThrow();
        expect(() => validateSourceClaimMutation('Scholarship', null, { ...scholarship, ...evidence, amountMin: 300 }, options)).toThrow(/Minimum benefit/);
    });
    it('accepts no source for private drafts but rejects unsafe supplied evidence', () => {
        expect(() => validateSourceClaimMutation('Scholarship', null, { ...scholarship, status: 'draft' }, options)).not.toThrow();
        expect(() => validateSourceClaimMutation('Scholarship', null, { ...scholarship, status: 'draft', sourceUrl: 'https://localhost/private' }, options)).toThrow();
    });
    it('rejects future/impossible retrieval dates and vague notes', () => {
        for (const value of ['2026-12-27', '2026-02-30', '1900-01-01']) {
            expect(() => validateSourceClaimMutation('Ranking', null, { ...ranking, ...evidence, sourceRetrievedAt: value }, options)).toThrow(/date/);
        }
        expect(() => validateSourceClaimMutation('Ranking', null, { ...ranking, ...evidence, sourceNote: 'yes' }, options)).toThrow(/source note/);
    });
    it.each(['javascript:alert(1)', 'http://authority.gov.in', 'https://example.org/rank', 'https://127.0.0.1/', 'https://user:pass@authority.gov.in/', 'https://www.nirfindia.org/?access_token=private'])('rejects unsafe evidence URL %#', (url) => {
        expect(validPublicEvidenceUrl(url)).toBe(false);
    });
    it('preserves omitted evidence and claim fields from older forms while allowing explicit clears', () => {
        expect(preserveOmittedSourceClaimFields('Scholarship', { sourceUrl: '', isFeatured: true }, {
            sourceUrl: undefined, sourceRetrievedAt: undefined, documentsRequired: [], isFeatured: true,
        })).toEqual({ sourceUrl: undefined, isFeatured: true });
    });
    it('does not affect unrelated public resource types', () => {
        expect(() => validateSourceClaimMutation('College', null, { status: 'published' }, options)).not.toThrow();
    });
});
