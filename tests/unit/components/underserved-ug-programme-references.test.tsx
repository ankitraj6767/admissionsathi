// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import snapshot from '../../../data/verified/underserved-ug-programme-references-1.json';
import { validateUnderservedProgrammeReferences } from '@/lib/underserved-ug-programme-references';
import { OfficialProgrammeReferences } from '@/components/colleges/official-programme-references';

describe('undergraduate references with historical source context', () => {
    it('renders explicit cycle, duration context, source note and separate official duration link', () => {
        const p = validateUnderservedProgrammeReferences(snapshot)[0]!.programmes[0]!;
        render(<OfficialProgrammeReferences programmes={[p]} />);
        expect(screen.getByText('Source scope: '+p.sourceScope)).toBeTruthy();
        expect(screen.getByText(p.evidenceNote!)).toBeTruthy();
        expect(screen.getByRole('link',{name:/Duration framework source/}).getAttribute('href')).toBe(p.additionalSourceUrl);
        expect(screen.getByText(/No claim about open admission/)).toBeTruthy();
    });
    it('hides the section for empty reference lists', () => {
        const {container}=render(<OfficialProgrammeReferences programmes={[]} />);
        expect(container.textContent).toBe('');
    });
});
