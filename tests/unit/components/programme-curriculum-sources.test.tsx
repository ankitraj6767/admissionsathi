// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ProgrammeCurriculumSources } from '@/components/colleges/programme-curriculum-sources';
import { validateProgrammeCurriculumSources } from '@/lib/programme-curriculum-sources';
import manifest from '../../../data/verified/programme-curriculum-sources-1.json';

describe('official curriculum source display', () => {
    const {rows} = validateProgrammeCurriculumSources(manifest);
    it('renders source scope, unknown year, proposed/historical labels and actual issuer links', () => {
        const selected = [rows[0]!,rows[5]!,rows[8]!];
        render(<ProgrammeCurriculumSources rows={selected} sourceOnly />);
        expect(screen.getByText(/Applicable academic year not stated/)).toBeTruthy();
        expect(screen.getByText(/2023 entering batch/)).toBeTruthy();
        expect(screen.getByText(/2025–2030 batch/)).toBeTruthy();
        expect(screen.getByText(/not stored admissions records/)).toBeTruthy();
        expect(screen.getByText(/not accreditation or admission guarantees/)).toBeTruthy();
        expect(screen.getByText('2026-12-26')).toBeTruthy();
        for (const r of selected) {
            expect(screen.getByRole('link',{name: new RegExp('Open official .*'+r.programmeName.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'))}).getAttribute('href')).toBe(r.sourceUrl);
        }
    });
    it('renders nothing for missing evidence', () => {
        const {container}=render(<ProgrammeCurriculumSources rows={[]} />);
        expect(container.childElementCount).toBe(0);
    });
});
