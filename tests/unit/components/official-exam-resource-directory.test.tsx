// @vitest-environment jsdom
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { beforeEach, afterEach, describe, expect, it } from 'vitest';
import { OfficialExamResourceDirectory } from '@/components/exams/official-exam-resource-directory';

beforeEach(()=>window.history.replaceState(null,'','/official-exam-resources'));
afterEach(()=>window.history.replaceState(null,'','/'));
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
    it('hydrates exact shared filter choices and uses real browser history without exposing typed search',async()=>{
        window.history.replaceState(null,'','/official-exam-resources?arbitrary=PRIVATE-QUERY#source-filters?exam=gate&kind=mock&edition=2027');
        render(<OfficialExamResourceDirectory/>);
        expect(screen.getByLabelText('Exam')).toHaveValue('gate');
        expect(screen.getByLabelText('Cycle')).toHaveValue('2027');
        expect(screen.getByRole('status')).toHaveTextContent('1 of 25');
        fireEvent.change(screen.getByRole('searchbox'),{target:{value:'private draft text'}});
        expect(window.location.href).not.toContain('private');
        fireEvent.change(screen.getByLabelText('Resource type'),{target:{value:'syllabus'}});
        expect(window.location.hash).toBe('#source-filters?exam=gate&kind=syllabus&edition=2027');
        expect(window.location.search).toBe('');
        fireEvent.change(screen.getByRole('searchbox'),{target:{value:''}});
        window.history.back();
        await waitFor(()=>expect(screen.getByLabelText('Resource type')).toHaveValue('mock'),{timeout:3000});
        expect(screen.getByRole('status')).toHaveTextContent('1 of 25');
        window.history.forward();
        await waitFor(()=>expect(screen.getByLabelText('Resource type')).toHaveValue('syllabus'),{timeout:3000});
        fireEvent.click(screen.getByRole('button',{name:'Clear filters'}));
        expect(window.location.hash).toBe('');
        expect(screen.getByRole('searchbox')).toHaveFocus();
        expect(screen.getByRole('status')).toHaveTextContent('25 of 25');
    },10000);
    it('rejects malformed shared choices with explicit recovery and no echo of arbitrary data',()=>{
        window.history.replaceState(null,'','/official-exam-resources#source-filters?exam=gate&exam=neet-ug&q=PRIVATE-CANARY');
        const {container}=render(<OfficialExamResourceDirectory/>);
        expect(screen.getByText('Linked source filters need checking')).toBeTruthy();
        expect(screen.queryByRole('link',{name:/Open official source/})).toBeNull();
        expect(container.innerHTML).not.toContain('PRIVATE-CANARY');
        fireEvent.click(screen.getByRole('button',{name:'Show all resources'}));
        expect(screen.getByRole('status')).toHaveTextContent('25 of 25');
        expect(window.location.hash).toBe('');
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
        expect(screen.getByRole('link', { name: /Check issuer for publication: JEE Advanced 2027 syllabus/ })).toBeTruthy();
    });
});
