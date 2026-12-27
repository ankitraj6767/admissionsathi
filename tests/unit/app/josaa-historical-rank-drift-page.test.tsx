// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {render,screen,within} from '@testing-library/react';
import Page,{metadata} from '@/app/(public)/josaa-historical-drift/page';
describe('JoSAA historical drift route',()=>{
    it('renders fixed evidence coverage, exact source rows and other archive links',async()=>{
        render(await Page({searchParams:Promise.resolve({})}));
        expect(screen.getByText('234')).toBeInTheDocument();
        expect(screen.getByText(/10 of 10 target rows matched/)).toBeInTheDocument();
        const patna=screen.getByRole('heading',{name:'National Institute of Technology Patna'}).closest('li')!;
        expect(within(patna).getByText('2025 source row 2638 · 2026 source row 2773')).toBeInTheDocument();
        expect(within(patna).getByText('+3,334')).toBeInTheDocument();
        expect(screen.getByRole('link',{name:'JoSAA 2025 archive'})).toHaveAttribute('href','https://josaa.admissions.nic.in/Applicant/seatmatrix/OpeningClosingRankArchieve.aspx');
        expect(screen.getByRole('link',{name:'JoSAA 2026 archive'})).toHaveAttribute('href','https://josaa.admissions.nic.in/Applicant/seatallotmentresult/currentorcr.aspx');
        expect(metadata.robots).toMatchObject({index:false});
        expect(screen.getByRole('button',{name:'Compare historical ranks'}).closest('form')).toHaveAttribute('method','get');
    });
    it('never widens a malformed scope',async()=>{
        render(await Page({searchParams:Promise.resolve({quota:['OS','HS']})}));
        expect(screen.getByRole('alert')).toHaveTextContent('No comparison shown');
        expect(screen.queryByRole('heading',{name:'Exact-pool evaluation'})).not.toBeInTheDocument();
    });
    it('shows no error estimate for a valid empty pool',async()=>{
        render(await Page({searchParams:Promise.resolve({quota:'JK',seatType:'ST (PwD)',genderPool:'Female-only (including Supernumerary)'})}));
        expect(screen.getByText('No 2026 targets exist for this selected pool. No error estimate.')).toBeInTheDocument();
        expect(screen.getAllByText('Not available')).toHaveLength(4);
    });
});
