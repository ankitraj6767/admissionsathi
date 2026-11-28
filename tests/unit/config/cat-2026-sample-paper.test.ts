import { describe, expect, it } from 'vitest';
import { CAT_2026_SAMPLE_PAPER, isCat2026SamplePaper } from '@/config/cat-2026-sample-paper';

describe('CAT 2026 previous-paper visibility', () => {
    it('requires the full seed fingerprint, not a matching title or slug', () => {
        expect(isCat2026SamplePaper(CAT_2026_SAMPLE_PAPER)).toBe(true);
        expect(isCat2026SamplePaper({ slug: CAT_2026_SAMPLE_PAPER.slug })).toBe(false);
        expect(isCat2026SamplePaper({ ...CAT_2026_SAMPLE_PAPER, description: 'Editorial record' })).toBe(false);
        expect(isCat2026SamplePaper({ ...CAT_2026_SAMPLE_PAPER, fileUrl: '/files/curated-cat-2026.pdf' })).toBe(false);
    });

    it('preserves other resources and years even if they use the sample file', () => {
        expect(isCat2026SamplePaper({ ...CAT_2026_SAMPLE_PAPER, type: 'guide' })).toBe(false);
        expect(isCat2026SamplePaper({ ...CAT_2026_SAMPLE_PAPER, year: 2025 })).toBe(false);
        expect(isCat2026SamplePaper({ ...CAT_2026_SAMPLE_PAPER, slug: 'cat-2025-question-paper' })).toBe(false);
        expect(isCat2026SamplePaper({ ...CAT_2026_SAMPLE_PAPER, relatedExamName: 'XAT' })).toBe(false);
    });
});
