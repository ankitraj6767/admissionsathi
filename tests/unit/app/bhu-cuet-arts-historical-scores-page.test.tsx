// @vitest-environment jsdom
import {render,screen} from '@testing-library/react';
import {describe,expect,it} from 'vitest';
import Page from '@/app/(public)/bhu-cuet-arts-historical-scores/page';
describe('BHU arts archive actual page',()=>{
    it('defaults to one exact source, scoped pagination, no personal score input',async()=>{
        const {container}=render(await Page({searchParams:Promise.resolve({})}));
        expect(screen.getAllByRole('article')).toHaveLength(24);
        expect(screen.getByText('340.4964911',{exact:false})).toBeInTheDocument();
        expect(screen.getByText(/18,586 portal aggregate rows/)).toBeInTheDocument();
        expect(container.querySelector('input:not([type=hidden]),textarea')).toBeNull();
        expect(screen.getByRole('link',{name:/Official selected aggregate CSV/})).toHaveAttribute('href','https://storage.bhu.ac.in/strapi-media/uploads/BPA_BFA_Cuttoffround1_bcf90a0b50.csv');
        const href=screen.getByRole('link',{name:/Next/}).getAttribute('href')!;
        expect(href).toContain('#bhu-arts-results');
        expect(new URL('https://test.invalid'+href).searchParams.get('round')).toBe('BFA - BPA Round 1');
    });
    it('exact trailing-space MOP-UP source, no sibling rows, category options specific to selected source',async()=>{
        const round='BPA-BFA MOP-UP Round 1 ';
        const {container,unmount}=render(await Page({searchParams:Promise.resolve({round})}));
        expect(screen.getAllByRole('article')).toHaveLength(23);
        expect(screen.getByText('287.231579',{exact:false})).toBeInTheDocument();
        expect(container.querySelector('input[name=round]')).toHaveValue(round);
        expect(screen.getByText(/Issuer label has a trailing space/)).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/Official selected aggregate CSV/})).toHaveAttribute('href','https://storage.bhu.ac.in/strapi-media/uploads/bpabfa_cutoffs1_64c8fcac46.csv');
        expect(screen.queryByText('340.4964911',{exact:false})).not.toBeInTheDocument();
        unmount();render(await Page({searchParams:Promise.resolve({round:round.trim()})}));
        expect(screen.getByRole('alert')).toBeInTheDocument();expect(screen.queryAllByRole('article')).toHaveLength(0);
    });
});
