// @vitest-environment jsdom
import {render,screen} from '@testing-library/react';
import {describe,expect,it} from 'vitest';
import Page from '@/app/(public)/bhu-cuet-spot2-historical-scores/page';
describe('BHU SPOT Round 2 aggregate historical source page',()=>{
    it('discloses ward, formatting differences, bounded source cells, no personal score field',async()=>{
        const {container}=render(await Page({searchParams:Promise.resolve({})}));
        expect(screen.getAllByRole('article')).toHaveLength(24);
        expect(screen.getByText('231.0184135',{exact:false})).toBeInTheDocument();
        expect(screen.getByText(/17 literal lowercase ward rows/)).toBeInTheDocument();
        expect(screen.getByText(/60 CSV programme cells/)).toBeInTheDocument();
        expect(screen.getByText(/No personal score input is requested/)).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/Official SPOT Round 2 aggregate CSV/})).toHaveAttribute('href','https://storage.bhu.ac.in/strapi-media/uploads/ugspotround2cutoff_4cdb10001c.csv');
        expect(container.querySelector('input,textarea')).toBeNull();
        expect(screen.getByRole('link',{name:/Next/})).toHaveAttribute('href','/bhu-cuet-spot2-historical-scores?page=2#bhu-results');
        expect(container.querySelector('#bhu-results')).toHaveAttribute('tabindex','-1');
        expect(container.querySelector('form')).toHaveAttribute('action','/bhu-cuet-spot2-historical-scores');
    });
    it('rejects unsupported adjacent-round category without widening',async()=>{
        render(await Page({searchParams:Promise.resolve({category:'Unreserved'})}));
        expect(screen.getByRole('alert')).toBeInTheDocument();
        expect(screen.queryAllByRole('article')).toHaveLength(0);
    });
    it('preserves the exact category scope in both pagination links',async()=>{
        render(await Page({searchParams:Promise.resolve({category:'general',page:'2'})}));
        expect(screen.getAllByRole('article')).toHaveLength(24);
        expect(screen.getByRole('link',{name:/Previous/})).toHaveAttribute('href','/bhu-cuet-spot2-historical-scores?category=general#bhu-results');
        expect(screen.getByRole('link',{name:/Next/})).toHaveAttribute('href','/bhu-cuet-spot2-historical-scores?category=general&page=3#bhu-results');
        expect(screen.getByLabelText('Seat category')).toHaveValue('general');
    });
});
