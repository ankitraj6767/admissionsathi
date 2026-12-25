import { describe, expect, it, vi } from 'vitest';
import { admissionState, currentIndiaDate, programmeEvidenceSchema } from '@/schemas/programme-evidence.schema';

const base = {
    id: '0123456789abcdef01234567',
    expectedUpdatedAt: '2026-12-25T12:00:00.000Z',
    programmeSourceUrl: '',
    admissionsUrl: '',
    retrievedOn: '',
    admissionStatus: 'unknown',
    studyMode: 'unknown',
    evidenceNote: '',
};

const sourced = {
    ...base,
    programmeSourceUrl: 'https://institute.edu/programmes/example',
    admissionsUrl: 'https://institute.edu/admissions/2027',
    retrievedOn: '2026-12-24',
    evidenceNote: 'The official notice lists applications for the 2027 intake.',
};

describe('programme evidence validation', () => {
    it('preserves true, false and unknown as different states', () => {
        expect(admissionState(true)).toBe('open');
        expect(admissionState(false)).toBe('closed');
        expect(admissionState(undefined)).toBe('unknown');
        expect(admissionState(null)).toBe('unknown');
        expect(admissionState('false')).toBe('unknown');
        expect(programmeEvidenceSchema.safeParse(base).success).toBe(true);
    });

    it('requires full reviewed evidence for asserted admission status or mode', () => {
        expect(programmeEvidenceSchema.safeParse({ ...base, admissionStatus: 'open' }).success).toBe(false);
        expect(programmeEvidenceSchema.safeParse({ ...base, admissionStatus: 'closed' }).success).toBe(false);
        expect(programmeEvidenceSchema.safeParse({ ...base, studyMode: 'Full Time' }).success).toBe(false);
        expect(programmeEvidenceSchema.safeParse({ ...sourced, admissionStatus: 'closed' }).success).toBe(true);
        expect(programmeEvidenceSchema.safeParse({ ...sourced, admissionStatus: 'open', evidenceNote: '' }).success).toBe(false);
    });

    it('rejects fake, credentialed, signed, internal, and non-HTTPS evidence URLs', () => {
        for (const url of ['javascript:alert(1)', 'http://institute.edu', 'https://example.org', 'https://127.1/',
            'https://login:secret@institute.edu/', 'https://institute.edu/portal?access_token=x']) {
            expect(programmeEvidenceSchema.safeParse({ ...sourced, admissionsUrl: url }).success).toBe(false);
        }
    });

    it('validates date-only reviewed dates, including the India rollover', () => {
        vi.useFakeTimers();
        try {
            vi.setSystemTime(new Date('2026-12-25T18:35:00Z'));
            expect(currentIndiaDate()).toBe('2026-12-26');
            expect(programmeEvidenceSchema.safeParse({ ...sourced, retrievedOn: '2026-12-26' }).success).toBe(true);
            expect(programmeEvidenceSchema.safeParse({ ...sourced, retrievedOn: '2026-12-27' }).success).toBe(false);
            expect(programmeEvidenceSchema.safeParse({ ...sourced, retrievedOn: '2026-02-30' }).success).toBe(false);
        } finally {
            vi.useRealTimers();
        }
    });

    it('rejects arbitrary write fields and malformed optimistic-concurrency token', () => {
        expect(programmeEvidenceSchema.safeParse({ ...sourced, college: 'untrusted' }).success).toBe(false);
        expect(programmeEvidenceSchema.safeParse({ ...sourced, admissionStatus: 'yes' }).success).toBe(false);
        expect(programmeEvidenceSchema.safeParse({ ...sourced, expectedUpdatedAt: 'yesterday' }).success).toBe(false);
    });
});
