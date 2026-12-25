// @vitest-environment jsdom
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { OfficialExamResourceDirectory } from '@/components/exams/official-exam-resource-directory';

describe('searchable official exam resource directory', () => {
    it('shows dated issuer links, filters and source scope without fake download actions', () => {
        render(<OfficialExamResourceDirectory />);
        expect(screen.getByRole('status').textContent).toContain('25 of 25');
        fireEvent.change(screen.getByLabelText('Exam'), { target: { value: 'gate' } });
        fireEvent.change(screen.getByLabelText('Resource type'), { target: { value: 'mock' } });
        fireEvent.change(screen.getByLabelText('Cycle'), { target: { value: '2027' } });
        expect(screen.getByRole('status').textContent).toContain('1 of 25');
        expect(screen.getByRole('link', { name: 'Open official source: GATE 2027 mock interface and RA sample' }).getAttribute('href')).toBe('https://gate2027.iitm.ac.in/mock_test_links');
        expect(screen.queryByRole('link', { name: /download/i })).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
        expect(screen.getByRole('status').textContent).toContain('25 of 25');
    });
    it('reports an honest no-match state and resets search', () => {
        render(<OfficialExamResourceDirectory />);
        fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'NEET 2027' } });
        expect(screen.getByRole('status').textContent).toContain('0 of 25');
        expect(screen.getByText('No matching official resources reviewed')).toBeTruthy();
        expect(screen.getByText(/does not mean the issuer has no resources/)).toBeTruthy();
        fireEvent.click(screen.getByRole('button', { name: 'Show all resources' }));
        expect(screen.getByRole('status').textContent).toContain('25 of 25');
        fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'JEE Advanced 2027 syllabus' } });
        expect(screen.getByText('Publication pending at review')).toBeTruthy();
        expect(screen.getByRole('link', { name: /Open official source: JEE Advanced 2027 syllabus/ })).toBeTruthy();
    });
});
