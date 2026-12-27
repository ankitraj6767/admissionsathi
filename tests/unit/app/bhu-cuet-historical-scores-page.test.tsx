// @vitest-environment jsdom
import {render,screen} from '@testing-library/react';
import {describe,expect,it} from 'vitest';
import Page from '@/app/(public)/bhu-cuet-historical-scores/page';
describe('BHU aggregate historical source page',()=>{
    it('discloses excluded WARD scope, bounded source cells, no personal score field or prediction',async()=>{
        const {container}=render(await Page({searchParams:Promise.resolve({})}));
        expect(screen.getAllByRole('article')).toHaveLength(24);
        expect(screen.getByText('343.8181717',{exact:false})).toBeInTheDocument();
        expect(screen.getByText(/103 literal WARD rows/)).toBeInTheDocument();
        expect(screen.getByText(/No personal score input is requested/)).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/official BHU cutoff portal/i})).toHaveAttribute('href','https://admission.bhu.ac.in/en/cutoff/UG/2026');
        expect(container.querySelector('input,textarea')).toBeNull();
        expect(screen.getByRole('link',{name:/Next/})).toHaveAttribute('href','/bhu-cuet-historical-scores?page=2');
    });
    it('rejects unsupported WARD and repeated filters without widening',async()=>{
        render(await Page({searchParams:Promise.resolve({category:'WARD'})}));
        expect(screen.getByRole('alert')).toBeInTheDocument();
        expect(screen.queryAllByRole('article')).toHaveLength(0);
    });
});
