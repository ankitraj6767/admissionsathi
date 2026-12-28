// @vitest-environment jsdom
import {render,screen} from '@testing-library/react';
import {describe,expect,it} from 'vitest';
import Page from '@/app/(public)/du-cuet-round2-historical-scores/page';
describe('DU Regular Round II source archive page',()=>{
    it('bounded actual page, independent scope, no personal score input',async()=>{
        const {container}=render(await Page({searchParams:Promise.resolve({})}));
        expect(screen.getAllByRole('article')).toHaveLength(24);
        expect(screen.getByText('690.5296')).toBeInTheDocument();
        expect(screen.getAllByText('Not listed').length).toBeGreaterThan(0);
        expect(screen.getByText(/separate from Round I and the Spot Round/)).toBeInTheDocument();
        expect(screen.getByText(/8,370 blank category cells/)).toBeInTheDocument();
        expect(container.querySelector('input,textarea')).toBeNull();
        expect(screen.getByRole('link',{name:/Next/})).toHaveAttribute('href','/du-cuet-round2-historical-scores?page=2#du-round2-results');
    });
    it('preserves source continuation link, exact score and scope',async()=>{
        render(await Page({searchParams:Promise.resolve({college:'Atma Ram Sanatan Dharma College',programme:'B.A. Program (Mathematics + Any other discipline subject from (English/Hindi/Sanskrit/Political Sc./Economics/Mathematics/Comp. App./History))'})}));
        expect(screen.getAllByRole('article')).toHaveLength(1);
        expect(screen.getByText('786.492')).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/Programme continuation/})).toHaveAttribute('href','https://admission.uod.ac.in/userfiles/downloads/2026/25072026_CutOff_UG_Round_Two_compressed.pdf#page=3');
    });
});
