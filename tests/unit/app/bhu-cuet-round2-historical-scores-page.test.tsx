// @vitest-environment jsdom
import {render,screen} from '@testing-library/react';
import {describe,expect,it} from 'vitest';
import Page from '@/app/(public)/bhu-cuet-round2-historical-scores/page';
describe('BHU Round-2 aggregate historical source page',()=>{
    it('discloses excluded ward, 216 formatting differences, bounded source cells, no personal score field or prediction',async()=>{
        const {container}=render(await Page({searchParams:Promise.resolve({})}));
        expect(screen.getAllByRole('article')).toHaveLength(24);
        expect(screen.getByText('372.0196904',{exact:false})).toBeInTheDocument();
        expect(screen.getByText(/95 literal lowercase ward rows/)).toBeInTheDocument();
        expect(screen.getByText(/216 CSV programme cells/)).toBeInTheDocument();
        expect(screen.getByText(/No personal score input is requested/)).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/Official Round-2 aggregate CSV/})).toHaveAttribute('href','https://storage.bhu.ac.in/strapi-media/uploads/08_programme_cutoffs_0da2f1e48d.csv');
        expect(container.querySelector('input,textarea')).toBeNull();
        expect(screen.getByRole('link',{name:/Next/})).toHaveAttribute('href','/bhu-cuet-round2-historical-scores?page=2#bhu-results');
        expect(container.querySelector('#bhu-results')).toHaveAttribute('tabindex','-1');
        expect(container.querySelector('form')).toHaveAttribute('action','/bhu-cuet-round2-historical-scores');
    });
    it('rejects unsupported Round-1 category without widening',async()=>{
        render(await Page({searchParams:Promise.resolve({category:'GENERAL'})}));
        expect(screen.getByRole('alert')).toBeInTheDocument();
        expect(screen.queryAllByRole('article')).toHaveLength(0);
    });
    it('keeps the exact selected scope in both pagination links while targeting the result heading',async()=>{
        render(await Page({searchParams:Promise.resolve({category:'Unreserved',page:'2'})}));
        expect(screen.getAllByRole('article')).toHaveLength(24);
        expect(screen.getByRole('link',{name:/Previous/})).toHaveAttribute('href','/bhu-cuet-round2-historical-scores?category=Unreserved#bhu-results');
        expect(screen.getByRole('link',{name:/Next/})).toHaveAttribute('href','/bhu-cuet-round2-historical-scores?category=Unreserved&page=3#bhu-results');
        expect(screen.getByLabelText('Seat category')).toHaveValue('Unreserved');
    });
});
