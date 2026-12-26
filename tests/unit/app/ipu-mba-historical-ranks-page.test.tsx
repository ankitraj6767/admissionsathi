// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {render,screen,fireEvent,within} from '@testing-library/react';
import Page,{generateMetadata} from '@/app/(public)/ipu-mba-historical-ranks/page';
describe('GGSIPU historical MBA source route',()=>{
    it('defaults to CAT, bounds rows at 24, no rank form without exact category',async()=>{
        const {container}=render(await Page({searchParams:Promise.resolve({})}));
        expect(container.querySelectorAll('li h3')).toHaveLength(24);
        expect(screen.queryByLabelText(/Matching source rank/)).not.toBeInTheDocument();
        expect(screen.getByRole('link',{name:'Next'})).toHaveAttribute('href','/ipu-mba-historical-ranks?exam=CAT&page=2');
    });
    it('requires exact source scope and local comparison only',async()=>{
        render(await Page({searchParams:Promise.resolve({exam:'CAT',category:'NOIAAI',q:'Army Institute'})}));
        const card=screen.getByText('CAT · Source serial 1 · NOIAAI · PDF page 1').closest('li')!;
        const rank=screen.getByLabelText(/Matching source rank/);
        expect(rank).toBeDisabled();
        fireEvent.click(screen.getByLabelText(/I have verified/));
        fireEvent.change(rank,{target:{value:'523'}});
        expect(within(card).getByText(/At or ahead of the printed historical Max Rank/)).toBeInTheDocument();
        fireEvent.change(rank,{target:{value:'524'}});
        expect(within(card).getByText(/Behind the printed historical Max Rank/)).toBeInTheDocument();
        expect(within(card).getByRole('link',{name:/Verify PDF page 1/})).toHaveAttribute('href',expect.stringContaining('20260803571309650.pdf#page=1'));
        expect((await generateMetadata({searchParams:Promise.resolve({exam:'CAT'})})).robots).toMatchObject({index:false});
    });
    it('keeps distinct CET annotations without ordinary comparison',async()=>{
        render(await Page({searchParams:Promise.resolve({exam:'CET',category:'OPDFHS'})}));
        const card=screen.getByText('CET · Source serial 21 · OPDFHS · PDF page 2').closest('li')!;
        expect(within(card).getByText('63')).toBeInTheDocument();
        expect(within(card).getByText('79')).toBeInTheDocument();
        expect(within(card).getByText('(VIII)')).toBeInTheDocument();
        fireEvent.click(screen.getByLabelText(/I have verified/));
        fireEvent.change(screen.getByLabelText(/Matching source rank/),{target:{value:'79'}});
        expect(within(card).getByText(/No ordinary rank comparison/)).toBeInTheDocument();
        expect(within(card).queryByText(/At or ahead of the printed historical Max Rank/)).not.toBeInTheDocument();
    });
});
