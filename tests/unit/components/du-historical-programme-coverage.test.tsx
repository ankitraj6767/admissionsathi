// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { DuHistoricalProgrammeCoverage } from '@/components/courses/du-historical-programme-coverage';
import manifest from '../../../data/verified/du-cuet-programme-crosswalk-2026-round1.json';

afterEach(cleanup);

describe('source-only exact DU programme coverage', () => {
    it('shows exact issuer scope and source links without inventing a live institution or exam relationship', () => {
        const entry = manifest.entries[0];
        const { container } = render(<DuHistoricalProgrammeCoverage course={{
            ...entry.canonicalCandidate, status: 'published', isDeleted: false,
        }} />);
        expect(screen.getByRole('heading', { name: 'Exact DU historical allocation evidence' })).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Hindu College — B.Sc.(H) Physics' })).toBeInTheDocument();
        expect(screen.getByText(/Source row 407, PDF page 17/)).toBeInTheDocument();
        expect(screen.getByText(/not an active college-course relationship/)).toBeInTheDocument();
        expect(screen.getByText(/source-only cross-reference/)).toBeInTheDocument();
        expect(screen.getByText(/initially shows UR/)).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Official allocation source/ })).toHaveAttribute('href', manifest.historicalAllocationSource.sourceUrl + '#page=17');
        expect(screen.getByRole('link', { name: /Reviewed programme source/ })).toHaveAttribute('href', entry.programme.supportingSourceUrls[0]);
        expect(screen.getByRole('link', { name: /CUET \/ CSAS policy/ })).toHaveAttribute('href', manifest.admissionRouteSource.url);
        const link = screen.getByRole('link', { name: /Explore exact historical scores/ }).getAttribute('href')!;
        const query = new URL(link, 'https://example.invalid').searchParams;
        expect(query.get('college')).toBe('Hindu College');
        expect(query.get('programme')).toBe('B.Sc. (Hons.) Physics');
        expect(query.get('category')).toBe('UR');
        expect(container.querySelector('a[href^="/colleges/"]')).toBeNull();
        expect(container.querySelector('a[href^="/exams/"]')).toBeNull();
    });

    it('withholds changed course level, unpublished identity and the explicit B.Com conflict entirely', () => {
        const course = { ...manifest.entries[2].canonicalCandidate, status: 'published', isDeleted: false };
        const { rerender, container } = render(<DuHistoricalProgrammeCoverage course={{ ...course, level: 'Undergraduate' }} />);
        expect(container).toBeEmptyDOMElement();
        rerender(<DuHistoricalProgrammeCoverage course={{ ...course, status: 'draft' }} />);
        expect(container).toBeEmptyDOMElement();
        rerender(<DuHistoricalProgrammeCoverage course={{ ...course, slug: 'b-com-hons', name: 'B.Com (Hons)', durationMonths: 48 }} />);
        expect(container).toBeEmptyDOMElement();
    });
});
