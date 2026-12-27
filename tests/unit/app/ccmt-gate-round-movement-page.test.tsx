// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {render,screen,within} from '@testing-library/react';
import Page,{metadata} from '@/app/(public)/ccmt-gate-round-movement/page';
describe('CCMT round movement route',()=>{
    it('shows fixed coverage, exact source cells, earlier-only distinction and bounded cards',async()=>{
        const {container}=render(await Page({searchParams:Promise.resolve({})}));
        expect(screen.getByText('1,220',{exact:true})).toBeInTheDocument();
        expect(screen.getByText('15 of 15 Round 3 target rows matched · 0 abstained · 10 earlier-only rows')).toBeInTheDocument();
        expect(container.querySelectorAll('li h3')).toHaveLength(24);
        const row=screen.getByRole('heading',{name:'Computer Science & Engineering'}).closest('li')!;
        expect(within(row).getByText('Round 2 source serial 4415 · Round 3 source serial 6389')).toBeInTheDocument();
        expect(within(row).getAllByText('758')).toHaveLength(2);
        expect(within(row).getByText('0')).toBeInTheDocument();
        expect(screen.getByRole('link',{name:'Next'})).toHaveAttribute('href',expect.stringContaining('page=2'));
        expect(screen.getByRole('link',{name:/Official GATE paper and qualifying-degree mapping/})).toHaveAttribute('href',expect.stringContaining('ccmt.admissions.nic.in'));
        expect(metadata.robots).toMatchObject({index:false});
    });
    it('fails closed for invalid/repeated scope',async()=>{
        render(await Page({searchParams:Promise.resolve({group:'G1'})}));
        expect(screen.getByRole('alert')).toHaveTextContent('No comparison shown');
        expect(screen.queryByRole('heading',{name:'National Institute of Technology, Tiruchirappalli'})).not.toBeInTheDocument();
    });
    it('preserves earlier-only scope on second page',async()=>{
        const {container}=render(await Page({searchParams:Promise.resolve({page:'2'})}));
        expect(container.querySelectorAll('li h3')).toHaveLength(1);
        expect(screen.getByText(/Earlier-only row. No exact Round 3 row was published/)).toBeInTheDocument();
        expect(screen.getByRole('link',{name:'Previous'})).toHaveAttribute('href',expect.stringContaining('group=Group+1'));
    });
});
