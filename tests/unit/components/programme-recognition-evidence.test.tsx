/** @vitest-environment jsdom */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import manifest from '../../../data/verified/programme-recognition-evidence-1.json';
import { validateRecognitionDataset } from '@/lib/programme-recognition-evidence';
import { ProgrammeRecognitionEvidence } from '@/components/colleges/programme-recognition-evidence';
const data = validateRecognitionDataset(manifest);
describe('programme recognition presentation', () => {
    it('shows no source section when no exact matches are supplied', () => {
        const { container } = render(<ProgrammeRecognitionEvidence rows={[]} />);
        expect(container.innerHTML).toBe('');
    });
    it('shows dated cycle and separately labels verification-only evidence', () => {
        const cmc = data.rows.find(r => r.sourceId === 'IR-D-C-45654')!;
        const aiims = data.rows.find(r => r.sourceId === 'IR-D-N-15')!;
        render(<ProgrammeRecognitionEvidence rows={[cmc, aiims]} />);
        expect(screen.getByText('2026–27 intake-list entry')).toBeTruthy();
        expect(screen.getByText('Verify course and year directly')).toBeTruthy();
        expect(screen.getByText('2026-09-18')).toBeTruthy();
        expect(screen.getAllByText('Listed academic year')).toHaveLength(1);
        expect(screen.getAllByRole('link', { name: /Open NMC source/ }).map(x => x.getAttribute('href'))).toEqual([cmc.sourceUrl, aiims.sourceUrl]);
        expect(screen.getByText(/not evidence of nonrecognition/)).toBeTruthy();
        expect(screen.getByText(/do not confirm admission availability/)).toBeTruthy();
    });
});
