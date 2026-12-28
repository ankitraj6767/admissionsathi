// @vitest-environment jsdom
import {render,screen} from '@testing-library/react';
import {describe,expect,it} from 'vitest';
import Page from '@/app/(public)/allahabad-cuet-law-historical-scores/page';
describe('Allahabad law source archive page',()=>{
    it('shows bounded 24 source rows, literal conflict and no private input',async()=>{
        const {container}=render(await Page({searchParams:Promise.resolve({})}));
        expect(screen.getAllByRole('article')).toHaveLength(24);
        expect(screen.getByText('577 & Above')).toBeInTheDocument();
        expect(screen.getByText(/index labels 10 August as the 5th notice/)).toBeInTheDocument();
        expect(screen.getByText(/Four non-aggregate rows/)).toBeInTheDocument();
        expect(container.querySelector('input,textarea')).toBeNull();
        expect(screen.getByRole('link',{name:/Next/})).toHaveAttribute('href','/allahabad-cuet-law-historical-scores?page=2#allahabad-results');
    });
    it('preserves reverse source score and exact dates rather than converts them',async()=>{
        render(await Page({searchParams:Promise.resolve({notice:'11th',category:'UR'})}));
        expect(screen.getAllByRole('article')).toHaveLength(1);
        expect(screen.getByText('547 to 545')).toBeInTheDocument();
        expect(screen.getByText(/19\/08\/2026 from 14:00/)).toBeInTheDocument();
    });
});
