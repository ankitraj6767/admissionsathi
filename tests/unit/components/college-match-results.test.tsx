// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CollegeMatchResults } from '@/components/match/college-match-results';
import { EMPTY_MATCH_OPTIONS, EMPTY_MATCH_PREFERENCES, type MatchResults } from '@/lib/college-match';

const mocks = vi.hoisted(() => ({ add: vi.fn(), remove: vi.fn(), ready: true }));
vi.mock('@/hooks/use-comparison', () => ({
    useComparison: () => ({ ready: mocks.ready, slugs: ['existing-college'], max: 4, add: mocks.add, remove: mocks.remove }),
}));
vi.mock('@/components/ui/intent-link', () => ({ IntentLink: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href} {...props}>{children}</a> }));

const result: MatchResults = {
    total: 1, page: 1, totalPages: 1, capped: false,
    colleges: [{
        slug: 'new-college', name: 'New College', city: 'New Delhi', state: 'Delhi', ownership: 'Government',
        annualFee: null, budgetStatus: 'unknown', sourceNote: 'NIRF source reviewed; tuition not verified.',
    }],
};

describe('CollegeMatchResults', () => {
    it('shows honest fee gaps and links to both comparison and application planner', () => {
        mocks.add.mockReturnValue({ ok: true });
        render(<CollegeMatchResults result={result} preferences={{ ...EMPTY_MATCH_PREFERENCES, annualBudget: 100000 }} options={EMPTY_MATCH_OPTIONS} />);
        const card = screen.getByRole('article');
        expect(within(card).getByText('Budget fit not confirmed')).toBeInTheDocument();
        expect(within(card).getByText('Annual tuition not verified')).toBeInTheDocument();
        fireEvent.click(within(card).getByRole('button', { name: 'Add New College to comparison' }));
        expect(mocks.add).toHaveBeenCalledWith('new-college');
        expect(screen.getByRole('status')).toHaveTextContent('New College added');
        expect(screen.getByRole('link', { name: /Compare selected/ })).toHaveAttribute('href', '/compare-colleges?colleges=existing-college');
        expect(screen.getByRole('link', { name: 'Plan selected (1)' })).toHaveAttribute('href', '/admission-planner?college=existing-college#catalogue-import');
        expect(within(card).getByRole('link', { name: 'Plan an application for New College' })).toHaveAttribute('href', '/admission-planner?college=new-college#catalogue-import');
    });

    it('does not present fabricated filler colleges when the selected preferences have no matches', () => {
        render(<CollegeMatchResults result={{ ...result, total: 0, colleges: [] }} preferences={EMPTY_MATCH_PREFERENCES} options={EMPTY_MATCH_OPTIONS} />);
        expect(screen.getByText('No published colleges match these preferences')).toBeInTheDocument();
        expect(screen.queryByRole('article')).not.toBeInTheDocument();
    });

    it('groups only this page by recorded status in unchanged order, links source evidence and labels unknowns', () => {
        const ordered: MatchResults = {...result,total:100,page:2,totalPages:9,colleges:[
            {...result.colleges[0],slug:'within',name:'Within Example',annualFee:{min:99999,max:99999},budgetStatus:'within',sourceNote:'Annual tuition fees verified: https://official.edu/fees'},
            {...result.colleges[0],slug:'unknown',name:'Unknown Example',city:'',state:'',ownership:'',annualFee:null,budgetStatus:'unknown',sourceNote:null},
            {...result.colleges[0],slug:'above',name:'Above Example',annualFee:{min:150000,max:200000},budgetStatus:'above', sourceNote:'Annual tuition fee source verified: https://official.edu/fees'},
        ]};
        render(<CollegeMatchResults result={ordered} preferences={{...EMPTY_MATCH_PREFERENCES,annualBudget:100000}} options={EMPTY_MATCH_OPTIONS} />);
        expect(screen.getAllByRole('article').map((card)=>within(card).getByRole('heading',{level:4}).textContent)).toEqual(['Within Example','Unknown Example','Above Example']);
        expect(screen.getByText('Budget group counts are for this page only.')).toBeInTheDocument();
        expect(screen.getByText('₹ 99,999 / year')).toBeInTheDocument();
        expect(screen.getAllByRole('link',{name:/Recorded annual fee source/})[0]).toHaveAttribute('href','https://official.edu/fees');
        const unknown = screen.getAllByRole('article')[1];
        expect(within(unknown).getAllByText('Not recorded')).toHaveLength(3);
        expect(within(unknown).getByText('Annual tuition not verified')).toBeInTheDocument();
        expect(screen.getByRole('link',{name:'Next →'})).toHaveAttribute('href','/college-match?run=1&budget=100000&page=3#match-results');
    });

    it('widens one actual catalogue filter without removing the non-excluding budget preference', () => {
        render(<CollegeMatchResults result={{...result,total:0,colleges:[]}} preferences={{...EMPTY_MATCH_PREFERENCES,state:'delhi',city:'new-delhi',discipline:'engineering',ownership:'Government',annualBudget:100000}} options={EMPTY_MATCH_OPTIONS} />);
        expect(screen.getByRole('link',{name:'Search any location'})).toHaveAttribute('href','/college-match?run=1&discipline=engineering&ownership=Government&budget=100000#match-results');
        expect(screen.getByRole('link',{name:'Search any discipline'})).toHaveAttribute('href','/college-match?run=1&state=delhi&city=new-delhi&ownership=Government&budget=100000#match-results');
        expect(screen.queryByText(/raise.*budget/i)).toBeNull();
    });

    it('reports tray hydration honestly and allows removing a choice saved elsewhere', () => {
        mocks.ready=false;
        const {rerender}=render(<CollegeMatchResults result={result} preferences={EMPTY_MATCH_PREFERENCES} options={EMPTY_MATCH_OPTIONS} />);
        expect(screen.getByRole('heading',{name:/Your comparison tray · Loading/})).toBeInTheDocument();
        expect(screen.queryByRole('link',{name:/Compare selected/})).toBeNull();
        mocks.ready=true;
        rerender(<CollegeMatchResults result={result} preferences={EMPTY_MATCH_PREFERENCES} options={EMPTY_MATCH_OPTIONS} />);
        fireEvent.click(screen.getByRole('button',{name:'Remove existing-college from tray'}));
        expect(mocks.remove).toHaveBeenCalledWith('existing-college');
    });


    it('keeps a real explicitly source-backed zero annual tuition amount', () => {
        const valid = {...result,colleges:[{...result.colleges[0],annualFee:{min:0,max:0},budgetStatus:'within' as const,sourceNote:'Annual tuition fee source verified: https://official.edu/fees'}]};
        render(<CollegeMatchResults result={valid} preferences={{...EMPTY_MATCH_PREFERENCES,annualBudget:0}} options={EMPTY_MATCH_OPTIONS} />);
        expect(screen.getByText('₹ 0 / year')).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/Recorded annual fee source/})).toHaveAttribute('href','https://official.edu/fees');
    });

    it('never turns a malformed or credential-bearing fee citation into a different source link', () => {
        const unsafe = {...result,colleges:[{...result.colleges[0],annualFee:{min:0,max:0},budgetStatus:'within' as const,sourceNote:'Annual tuition fees verified: https://official.edu@other.example/fees'}]};
        render(<CollegeMatchResults result={unsafe} preferences={{...EMPTY_MATCH_PREFERENCES,annualBudget:0}} options={EMPTY_MATCH_OPTIONS} />);
        expect(screen.getByText('Annual tuition not verified')).toBeInTheDocument();
        expect(screen.queryByText('₹ 0 / year')).not.toBeInTheDocument();
        expect(screen.queryByText('Recorded range within target')).not.toBeInTheDocument();
        expect(screen.queryByRole('link',{name:/Recorded annual fee source/})).toBeNull();
    });

});
