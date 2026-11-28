// Exact provenance of the generated row in db/seeds/seed-modules.ts.
// A curated replacement at the same slug with its own source remains visible.
export const CAT_2026_SAMPLE_PAPER = {
    slug: 'cat-2026-question-paper',
    type: 'previous_year_paper',
    year: 2026,
    relatedExamName: 'CAT',
    fileUrl: '/resources/sample-paper.pdf',
    description: 'Complete CAT 2026 question paper with the official answer key. Demonstration record.',
} as const;

type SampleFingerprint = keyof typeof CAT_2026_SAMPLE_PAPER;

export function isCat2026SamplePaper(resource: Partial<Record<SampleFingerprint, unknown>>): boolean {
    return (Object.keys(CAT_2026_SAMPLE_PAPER) as SampleFingerprint[])
        .every((field) => resource[field] === CAT_2026_SAMPLE_PAPER[field]);
}
