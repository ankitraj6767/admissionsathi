// @vitest-environment jsdom
import {render,screen} from '@testing-library/react';
import {describe,expect,it} from 'vitest';
import Page from '@/app/(public)/ipu-law-round1-historical-ranks/page';
describe('GGSIPU historical ranks page',()=>{
    it('renders only one source category with all exact rows and source attribution',async()=>{
        const {container}=render(await Page({searchParams:Promise.resolve({category:'OPDFOS'})}));
        expect(screen.getAllByRole('article')).toHaveLength(23);
        expect(screen.getAllByText('14330(VI)')).toHaveLength(2);
        expect(screen.getByText(/does not establish equivalence to national AIR/)).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/Official Round 1 PDF/})).toHaveAttribute('href','https://cdnbbsr.s3waas.gov.in/s3ea119a40c1592979f51819b0bd38d39d/uploads/2026/07/202607011810388334.pdf');
        expect(container.querySelector('input,textarea')).toBeNull();
    });
    it('rejects repeated source scope without displaying result rows',async()=>{
        render(await Page({searchParams:Promise.resolve({category:['NOKMAI','OPNOHS']})}));
        expect(screen.getByRole('alert')).toBeInTheDocument();
        expect(screen.queryAllByRole('article')).toHaveLength(0);
    });
});
