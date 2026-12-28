// @vitest-environment jsdom
import {render,screen} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/nlu-delhi-historical-admission-context/page';
describe('NLU historical admission context page',()=>{
    it('displays source references and explicit non-prediction caveats',()=>{
        const {container}=render(<Page/>);
        expect(screen.getAllByRole('article')).toHaveLength(9);
        expect(screen.getByText('2,639')).toBeInTheDocument();
        expect(screen.getByText(/not necessarily an AILET-only test-taker population/)).toBeInTheDocument();
        expect(screen.getByText(/No verified 2026 cutoff is represented here/)).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/Official annual report PDF · page 109/})).toHaveAttribute('href','https://nludelhi.ac.in/wp-content/uploads/2026/04/annual-report-20-1-26.pdf#page=109');
        expect(container.querySelector('form,input,textarea')).toBeNull();
    });
});
