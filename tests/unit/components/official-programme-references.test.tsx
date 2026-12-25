/** @vitest-environment jsdom */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { OfficialProgrammeReferences } from '@/components/colleges/official-programme-references';
import { validateProgrammeReferences } from '@/lib/programme-reference-fallback';
import p1 from '../../../data/verified/programmes-1.json';

describe('read-only programme reference presentation', () => {
    it('renders nothing when no verified absence is established', () => {
        const { container } = render(<OfficialProgrammeReferences programmes={[]} />);
        expect(container.innerHTML).toBe('');
    });
    it('labels the reference separately, with official source and no pretend database course link', () => {
        const programme = validateProgrammeReferences([p1])[0]!.programmes[0]!;
        render(<OfficialProgrammeReferences programmes={[programme]} />);
        expect(screen.getByRole('heading', { name: 'Official programme references' })).toBeTruthy();
        expect(screen.getByText(/not yet published catalogue programme records/)).toBeTruthy();
        expect(screen.getByRole('heading', { name: programme.programmeName })).toBeTruthy();
        expect(screen.getByRole('link', { name: /Programme source/ }).getAttribute('href')).toBe(programme.programmeSourceUrl);
        expect(screen.getByRole('link', { name: /Official admissions source/ }).getAttribute('href')).toBe(programme.admissionsUrl);
        expect(screen.getByText(/No claim about open admission/)).toBeTruthy();
        expect(screen.getAllByRole('link')).toHaveLength(2);
    });
});
