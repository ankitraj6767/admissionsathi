// @vitest-environment jsdom
import {render,screen} from '@testing-library/react';
import {describe,expect,it} from 'vitest';
import Page from '@/app/(public)/bhu-cuet-spot1-historical-scores/page';
describe('BHU Spot Round 1 aggregate historical source page',()=>{
    it('discloses ward, formatting differences, bounded source cells, no personal score field',async()=>{
        const {container}=render(await Page({searchParams:Promise.resolve({})}));
        expect(screen.getAllByRole('article')).toHaveLength(24);
        expect(screen.getByText('315.1532078',{exact:false})).toBeInTheDocument();
        expect(screen.getByText(/16 literal lowercase ward rows/)).toBeInTheDocument();
        expect(screen.getByText(/60 CSV programme cells/)).toBeInTheDocument();
        expect(screen.getByText(/No personal score input is requested/)).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/Official Spot Round 1 aggregate CSV/})).toHaveAttribute('href','https://storage.bhu.ac.in/strapi-media/uploads/SPOT_Round1cutoff_d1c528eea0.csv');
        expect(container.querySelector('input,textarea')).toBeNull();
        expect(screen.getByRole('link',{name:/Next/})).toHaveAttribute('href','/bhu-cuet-spot1-historical-scores?page=2#bhu-results');
        expect(container.querySelector('#bhu-results')).toHaveAttribute('tabindex','-1');
        expect(container.querySelector('form')).toHaveAttribute('action','/bhu-cuet-spot1-historical-scores');
    });
    it('rejects unsupported adjacent-round category without widening',async()=>{
        render(await Page({searchParams:Promise.resolve({category:'Unreserved'})}));
        expect(screen.getByRole('alert')).toBeInTheDocument();
        expect(screen.queryAllByRole('article')).toHaveLength(0);
    });
    it('preserves the exact category scope in both pagination links',async()=>{
        render(await Page({searchParams:Promise.resolve({category:'general',page:'2'})}));
        expect(screen.getAllByRole('article')).toHaveLength(24);
        expect(screen.getByRole('link',{name:/Previous/})).toHaveAttribute('href','/bhu-cuet-spot1-historical-scores?category=general#bhu-results');
        expect(screen.getByRole('link',{name:/Next/})).toHaveAttribute('href','/bhu-cuet-spot1-historical-scores?category=general&page=3#bhu-results');
        expect(screen.getByLabelText('Seat category')).toHaveValue('general');
    });
});
