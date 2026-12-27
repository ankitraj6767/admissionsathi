// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {render,screen,within} from '@testing-library/react';
import Page,{metadata} from '@/app/(public)/nift-ug-round-movement/page';
describe('NIFT UG round movement route',()=>{
    it('shows fixed coverage, exact scope and the noninteger row without rounding',async()=>{
        const {container}=render(await Page({searchParams:Promise.resolve({})}));
        expect(screen.getByText('244',{exact:true})).toBeInTheDocument();
        expect(screen.getByText('10 of 11 later-round target rows matched · 1 abstained · 9 earlier-only rows')).toBeInTheDocument();
        expect(container.querySelectorAll('li h3')).toHaveLength(11);
        const row=screen.getByRole('heading',{name:'NIFT Bhubaneswar'}).closest('li')!;
        expect(within(row).getByText('1406.5')).toBeInTheDocument();
        expect(within(row).getByText(/no rounding or numeric comparison/)).toBeInTheDocument();
        expect(within(row).getByText(/Later source serial 1245/)).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/Official opening and closing rank table/})).toHaveAttribute('href',expect.stringContaining('admissions.nic.in/NIFT/'));
        expect(metadata.robots).toMatchObject({index:false});
    });
    it('fails closed for repeated or unsupported filters',async()=>{
        render(await Page({searchParams:Promise.resolve({category:['Open','OBC']})}));
        expect(screen.getByRole('alert')).toHaveTextContent('No comparison shown');
        expect(screen.queryByRole('heading',{name:/Full archive coverage/})).not.toBeInTheDocument();
    });
    it('withholds numeric errors for a valid empty scope',async()=>{
        render(await Page({searchParams:Promise.resolve({quota:'Jammu/Kashmir/Ladakh Quota',category:'OBC (PwD)'})}));
        expect(screen.getByRole('status')).toHaveTextContent('No numerical comparison');
        expect(screen.getAllByText('Unavailable')).toHaveLength(4);
    });
});
