// @vitest-environment jsdom
import {render,screen} from '@testing-library/react';
import {describe,expect,it} from 'vitest';
import Page from '@/app/(public)/du-cuet-spot-historical-scores/page';
describe('DU Spot Round source archive page',()=>{
    it('bounded actual page, explicit independent round and no personal score input',async()=>{
        const {container}=render(await Page({searchParams:Promise.resolve({})}));
        expect(screen.getAllByRole('article')).toHaveLength(24);
        expect(screen.getByText('340.1865')).toBeInTheDocument();
        expect(screen.getAllByText('Not listed').length).toBeGreaterThan(0);
        expect(screen.getByText(/Spot Round as independent of earlier rounds/)).toBeInTheDocument();
        expect(screen.getByText(/9,232 blank category cells/)).toBeInTheDocument();
        expect(container.querySelector('input,textarea')).toBeNull();
        expect(screen.getByRole('link',{name:/Next/})).toHaveAttribute('href','/du-cuet-spot-historical-scores?page=2#du-spot-results');
    });
    it('exact scope selection with no invented blank score',async()=>{
        render(await Page({searchParams:Promise.resolve({college:'Acharya Narendra Dev College',programme:'B.Sc. (Hons.) Computer Science',category:'UR'})}));
        expect(screen.getByRole('status')).toHaveTextContent('No listed source scores');
        expect(screen.queryAllByRole('article')).toHaveLength(0);
    });
});
