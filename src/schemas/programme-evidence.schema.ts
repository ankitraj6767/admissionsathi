import { z } from 'zod';
import { STUDY_MODES } from '@/config/constants';
import { safeRecordedProgrammeSource, safeProgrammeReviewedDay } from '@/lib/programme-source-policy';

export const ADMISSION_STATES = ['unknown', 'open', 'closed'] as const;
export type AdmissionState = typeof ADMISSION_STATES[number];
export const PROGRAMME_STUDY_MODES = ['unknown', ...STUDY_MODES] as const;
export type ProgrammeStudyMode = typeof PROGRAMME_STUDY_MODES[number];

export function admissionState(value: unknown): AdmissionState {
    return value === true ? 'open' : value === false ? 'closed' : 'unknown';
}

/** Indian calendar date, not an invented time of day. */
export function currentIndiaDate(now = new Date()): string {
    return new Date(now.getTime() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

const publicSourceInput = z.string().trim().max(1000).transform((input, ctx) => {
    if (!input) return '';
    const safe = safeRecordedProgrammeSource(input);
    if (!safe) {
        ctx.addIssue({ code: 'custom', message: 'Enter a public HTTPS institution or admissions source, without credentials or access tokens.' });
        return z.NEVER;
    }
    return safe;
});

export const programmeEvidenceSchema = z.object({
    id: z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid programme ID'),
    expectedUpdatedAt: z.iso.datetime({ offset: true }),
    programmeSourceUrl: publicSourceInput,
    admissionsUrl: publicSourceInput,
    retrievedOn: z.union([z.literal(''), z.iso.date()]),
    admissionStatus: z.enum(ADMISSION_STATES),
    studyMode: z.enum(PROGRAMME_STUDY_MODES),
    evidenceNote: z.string().trim().max(1000),
}).strict().superRefine((input, ctx) => {
    const hasEvidence = Boolean(input.programmeSourceUrl || input.admissionsUrl || input.retrievedOn || input.evidenceNote);
    const makesClaim = input.admissionStatus !== 'unknown' || input.studyMode !== 'unknown';

    if (hasEvidence || makesClaim) {
        const fields = [
            ['programmeSourceUrl', 'Enter the official programme source URL.'],
            ['admissionsUrl', 'Enter the official admissions source URL.'],
            ['retrievedOn', 'Enter the date this source was reviewed.'],
        ] as const;
        for (const [field, message] of fields) {
            if (!input[field]) ctx.addIssue({ code: 'custom', path: [field], message });
        }
    }

    if (input.retrievedOn && !safeProgrammeReviewedDay(input.retrievedOn)) {
        ctx.addIssue({ code: 'custom', path: ['retrievedOn'], message: 'Enter an actual source checked date (2000 or later), no later than today.' });
    }

    if (makesClaim && !input.evidenceNote) {
        ctx.addIssue({ code: 'custom', path: ['evidenceNote'], message: 'Record which official notice and admission cycle support the stated value.' });
    }
});

export type ProgrammeEvidenceInput = z.output<typeof programmeEvidenceSchema>;
