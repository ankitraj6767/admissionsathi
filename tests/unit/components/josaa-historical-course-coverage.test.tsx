// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import manifest from '../../../data/verified/josaa-2026-round5-course-crosswalk.json';
import { JosaaHistoricalCourseCoverage } from '@/components/courses/josaa-historical-course-coverage';

afterEach(cleanup);

describe('source-only JoSAA engineering qualification coverage', () => {
    it('shows separate verified CSE institute scopes, literal quota labels and no inferred personal filters or college relationship', () => {
        const course = { ...manifest.entries[0].canonicalCandidate, status: 'published', isDeleted: false };
        const { container } = render(<JosaaHistoricalCourseCoverage course={course} />);
        expect(screen.getByRole('heading', { name: 'Exact JoSAA historical engineering ranks' })).toBeInTheDocument();
        expect(screen.getByText('Computer Science and Engineering (4 Years, Bachelor of Technology)')).toBeInTheDocument();
        expect(screen.getByText('250 published rank pairs · 10 institute/campus labels')).toBeInTheDocument();
        expect(screen.getByText('140 published rank pairs · 10 institute/campus labels')).toBeInTheDocument();
        expect(screen.getByText('108 published rank pairs · 10 institute/campus labels')).toBeInTheDocument();
        const links = screen.getAllByRole('link', { name: /Explore exact .* rank rows/ });
        expect(links).toHaveLength(3);
        expect(links.map(link => new URL(link.getAttribute('href')!, 'https://fixture.invalid').searchParams.get('scope'))).toEqual(['NIT', 'IIIT', 'GFTI']);
        for (const link of links) {
            const url = new URL(link.getAttribute('href')!, 'https://fixture.invalid');
            expect([...url.searchParams.keys()]).toEqual(['scope', 'programme']);
            expect(url.searchParams.get('programme')).toBe(manifest.entries[0].issuerProgrammeLabel);
        }
        fireEvent.click(screen.getAllByText('Source quota and seat labels')[0]);
        expect(screen.getByText('GO, HS, JK, LA, OS')).toBeInTheDocument();
        expect(screen.getAllByText(/not every combination exists/)).toHaveLength(3);
        expect(screen.getByText(/not your institute, quota, category, gender pool or rank/)).toBeInTheDocument();
        expect(container.querySelector('a[href^="/colleges/"]')).toBeNull();
        expect(container.querySelector('input')).toBeNull();
    });

    it('withholds unreviewed ECE and preserves exact EE coverage without fabricating IIIT rows', () => {
        const course = { ...manifest.entries[1].canonicalCandidate, status: 'published', isDeleted: false };
        const { rerender, container } = render(<JosaaHistoricalCourseCoverage course={course} />);
        expect(screen.getByText('48 published rank pairs · 2 institute/campus labels')).toBeInTheDocument();
        expect(screen.getByText('10 published rank pairs · 1 institute/campus label')).toBeInTheDocument();
        expect(screen.queryByRole('link', { name: /Explore exact IIIT rank rows/ })).not.toBeInTheDocument();
        rerender(<JosaaHistoricalCourseCoverage course={{ ...course, slug: 'b-tech-ece', name: 'B.Tech. in Electronics and Communication Engineering' }} />);
        expect(container).toBeEmptyDOMElement();
        rerender(<JosaaHistoricalCourseCoverage course={{ ...course, categoryName: 'Science' }} />);
        expect(container).toBeEmptyDOMElement();
    });
});
