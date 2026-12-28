// @vitest-environment jsdom
import {cleanup,render,screen} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import JeeMainPage from '@/app/(public)/jee-main-historical-rank-match/page';
import JacDelhiPage from '@/app/(public)/jac-delhi-cutoffs/page';
import JacChandigarhPage from '@/app/(public)/jac-chandigarh-historical-ranks/page';
import {publicPrefetchMode} from '@/lib/public-link-prefetch';
vi.mock('@/components/predictors/jee-main-rank-match-rows',()=>({JeeMainRankMatchRows:()=> <div>Existing JoSAA record results</div>}));
vi.mock('@/components/predictors/jac-delhi-cutoff-explorer',()=>({JacDelhiCutoffExplorer:()=> <div>Existing JAC Delhi explorer</div>}));
afterEach(cleanup);
describe('separate engineering counselling evidence navigation',()=>{
    it('exposes clean Chandigarh links from JoSAA and Delhi without rank conflation',async()=>{
        const {unmount}=render(await JeeMainPage({searchParams:Promise.resolve({})}));
        expect(screen.getByRole('link',{name:/Explore JAC Chandigarh historical ranks/})).toHaveAttribute('href','/jac-chandigarh-historical-ranks');
        expect(screen.getByText(/not interchangeable with JoSAA rank lists/)).toBeInTheDocument();
        expect(screen.getByText('Existing JoSAA record results')).toBeInTheDocument();
        unmount();
        render(<JacDelhiPage/>);
        expect(screen.getByRole('link',{name:/Explore JAC Chandigarh historical ranks/})).toHaveAttribute('href','/jac-chandigarh-historical-ranks');
        expect(screen.getByText(/Do not use the JAC Delhi rank definitions/)).toBeInTheDocument();
        expect(screen.getByText('Existing JAC Delhi explorer')).toBeInTheDocument();
    });
    it('keeps return links fixed even when a Chandigarh filter is applied',async()=>{
        render(await JacChandigarhPage({searchParams:Promise.resolve({round:'SPOT Round'})}));
        expect(screen.getByRole('link',{name:/JoSAA historical JEE Main rank matching/})).toHaveAttribute('href','/jee-main-historical-rank-match');
        expect(screen.getByRole('link',{name:/Separate JAC Delhi historical ranks/})).toHaveAttribute('href','/jac-delhi-cutoffs');
        expect(screen.getByRole('status')).toHaveTextContent('109 source rows');
        expect(screen.getAllByRole('article')).toHaveLength(24);
    });
    it('keeps all three crosslink destinations outside speculative prefetch',()=>{
        for(const href of ['/jac-chandigarh-historical-ranks','/jee-main-historical-rank-match','/jac-delhi-cutoffs'])expect(publicPrefetchMode(href)).toBe('none');
    });
});
