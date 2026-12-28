// @vitest-environment jsdom
import {render,screen} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import Page from '@/app/(public)/jac-chandigarh-historical-ranks/page';
describe('JAC Chandigarh historical rank evidence page',()=>{
    it('renders exact bounded first page and official report',async()=>{
        const {container}=render(await Page({searchParams:Promise.resolve({})}));
        expect(screen.getAllByRole('article')).toHaveLength(24);
        expect(screen.getByText('335903.00')).toBeInTheDocument();
        expect(screen.getByRole('status')).toHaveTextContent('230 source rows · Page 1 of 10');
        expect(screen.getByRole('link',{name:/Official 2026 OR-CR report/})).toHaveAttribute('href','https://admissions.nic.in/JACCHD/applicant/report/orcrreport.aspx?boardid=113012621');
        expect(container.querySelector('input,textarea')).toBeNull();
    });
    it('rejects repeated source selection',async()=>{
        render(await Page({searchParams:Promise.resolve({round:['Round 1','Round 2']})}));
        expect(screen.getByRole('alert')).toBeInTheDocument();
        expect(screen.queryAllByRole('article')).toHaveLength(0);
    });
});
