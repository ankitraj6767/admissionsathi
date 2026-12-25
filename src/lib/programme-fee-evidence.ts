import { z } from 'zod';

export const FEE_BASES = [
    'per_semester', 'first_semester', 'per_academic_year', 'programme_total',
    'one_time_at_admission', 'per_term', 'academic_year_total_as_published',
    'admission_payment_component',
] as const;
const text = (limit: number) => z.string().trim().min(1).max(limit);
const https = z.string().url().refine(value => {
    const u = new URL(value);
    return u.protocol === 'https:' && !u.username && !u.password && !u.port;
}, 'Expected credential-free HTTPS link');
const year = z.string().regex(/^(?:19|20)\d{2}(?:-\d{2})?$/);
const date = z.string().date();
const sourceId = z.string().regex(/^IR-[A-Z]+-[A-Z]+-\d+$/);

export const OFFICIAL_FEE_DOMAINS: Readonly<Record<string, readonly string[]>> = {
    'IR-E-U-0456': ['iitm.ac.in'], 'IR-E-I-1074': ['iitd.ac.in'], 'IR-E-U-0306': ['iitb.ac.in'], 'IR-E-I-1075': ['iitk.ac.in'],
    'IR-M-S-8890': ['iima.ac.in'], 'IR-M-S-8903': ['iimb.ac.in'], 'IR-M-S-8909': ['iimk.ac.in'], 'IR-M-S-8959': ['iiml.ac.in'],
    'IR-D-N-15': ['aiims.edu', 'aiimsexams.ac.in'], 'IR-D-C-45654': ['cmch-vellore.edu', 'cmcvellore.ac.in'],
    'IR-L-N-18': ['nalsar.ac.in'], 'IR-A-U-0127': ['cept.ac.in'],
    'IR-E-U-0467': ['nitt.edu'], 'IR-M-S-8918': ['iimidr.ac.in'], 'IR-M-U-1006': ['iimbg.ac.in'],
    'IR-P-U-0380': ['niper.ac.in', 'niper.gov.in'], 'IR-P-N-14': ['niperahm.ac.in', 'niper.gov.in'],
    'IR-G-C-45375': ['niftem-t.ac.in'],
    'IR-P-U-0391': ['bits-pilani.ac.in', 'bitsadmission.com'], 'IR-P-U-0078': ['puchd.ac.in'],
    'IR-C-C-6415': ['lsr.edu.in'], 'IR-A-U-0627': ['spav.ac.in'], 'IR-L-U-0585': ['nujs.edu'],
    'IR-L-U-0238': ['nls.ac.in'], 'IR-L-U-0111': ['nludelhi.ac.in', 'nationallawuniversitydelhi.in'],
};
export function isOfficialFeeEvidenceUrl(value: string, sourceId: string): boolean {
    try {
        const u = new URL(value);
        return u.protocol === 'https:' && !u.username && !u.password && !u.port &&
            Boolean(OFFICIAL_FEE_DOMAINS[sourceId]?.some(d => u.hostname === d || u.hostname.endsWith('.' + d)));
    } catch { return false; }
}

export const feeFactSchema = z.object({
    feeType: text(120), amount: z.number().int().nonnegative().max(100_000_000),
    currency: z.enum(['INR', 'USD']), basis: z.enum(FEE_BASES),
    applicableCategory: text(300),
    note: text(700).optional(), includes: text(700).optional(), excludes: text(700).optional(),
    waiver: text(250).optional(), refundable: z.boolean().optional(), provisional: z.boolean().optional(),
    installments: z.number().int().positive().max(100).optional(),
    appliesToYears: z.array(year).min(1).max(10).optional(),
    appliesToCourseYears: z.array(z.number().int().positive().max(12)).min(1).max(12).optional(),
}).strict();

export const programmeFeeScheduleSchema = z.object({
    sourceId, institutionName: text(220), city: text(120), state: text(100),
    programmeName: text(180), programmeSourceUrl: https, academicCycle: year,
    sourceUrl: https, sourceSection: text(300), retrievedOn: date,
    fees: z.array(feeFactSchema).min(1).max(100), sourceNotes: z.array(text(1000)).max(25),
    historical: z.literal(true).optional(), campus: text(180).optional(),
}).strict();

export const storedFeeScheduleSchema = programmeFeeScheduleSchema.extend({
    evidenceId: z.string().regex(/^[a-f0-9]{64}$/),
    evidenceHash: z.string().regex(/^[a-f0-9]{64}$/),
}).strict().superRefine((row, ctx) => {
    for (const key of ['sourceUrl', 'programmeSourceUrl'] as const) {
        if (!isOfficialFeeEvidenceUrl(row[key], row.sourceId)) ctx.addIssue({
            code: 'custom', path: [key], message: 'Expected reviewed official institution evidence URL',
        });
    }
});
export const storedFeeScheduleListSchema = z.array(storedFeeScheduleSchema).max(100)
    .superRefine((rows, ctx) => {
        const keys = new Set<string>();
        for (const [index, row] of rows.entries()) {
            if (keys.has(row.evidenceId)) ctx.addIssue({
                code: 'custom', path: [index, 'evidenceId'], message: 'Duplicate schedule evidence ID',
            });
            keys.add(row.evidenceId);
        }
    });

export const programmeFeeDatasetSchema = z.object({
    schemaVersion: z.literal(1), retrievedOn: date, purpose: text(500),
    notes: z.array(text(1000)).max(25),
    rows: z.array(programmeFeeScheduleSchema).min(1).max(1000),
    blockers: z.array(z.object({
        sourceId, programmeName: text(180), reason: text(1000), sourceUrl: https.optional(),
    }).strict()).max(1000),
}).strict();

export type ProgrammeFeeFact = z.infer<typeof feeFactSchema>;
export type ProgrammeFeeSchedule = z.infer<typeof programmeFeeScheduleSchema>;
export type StoredProgrammeFeeSchedule = z.infer<typeof storedFeeScheduleSchema>;
export type ProgrammeFeeDataset = z.infer<typeof programmeFeeDatasetSchema>;

export const FEE_BASIS_LABELS: Record<ProgrammeFeeFact['basis'], string> = {
    per_semester: 'Per semester', first_semester: 'First semester only',
    per_academic_year: 'Per academic year', programme_total: 'Whole programme',
    one_time_at_admission: 'One-time at admission', per_term: 'Per term',
    academic_year_total_as_published: 'Academic-year total as published',
    admission_payment_component: 'Admission-payment component; recurring frequency unspecified',
};

/** Deliberately provides no annualization or generic budget amount. */
export function formatFeeEvidenceAmount(fact: ProgrammeFeeFact): string {
    return new Intl.NumberFormat(fact.currency === 'INR' ? 'en-IN' : 'en-US', {
        style: 'currency', currency: fact.currency, maximumFractionDigits: 0,
    }).format(fact.amount);
}

/** Preserve category/cycle/fee type; display never interprets a fee waiver as free education. */
export function feeEvidenceNotice(schedule: ProgrammeFeeSchedule): string[] {
    return [
        ...(schedule.historical ? ['Historical schedule; current fees not verified.'] : []),
        ...(schedule.fees.some(f => f.provisional) ? ['Contains provisional amounts subject to approval or revision.'] : []),
        'Applicable categories and fee basis vary. Verify with the official institution before applying.',
    ];
}
