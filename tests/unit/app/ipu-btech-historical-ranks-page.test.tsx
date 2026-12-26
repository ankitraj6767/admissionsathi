// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {fireEvent,render,screen,within} from '@testing-library/react';
import IpuBtechPage,{generateMetadata} from '@/app/(public)/ipu-btech-historical-ranks/page';

describe('GGSIPU B.Tech historical source route',()=>{
    it('bounds first page to 36 cards and only exposes optional rank for a selected category',async()=>{
        const {container}=render(await IpuBtechPage({searchParams:Promise.resolve({})}));
        expect(container.querySelectorAll('li h3')).toHaveLength(36);
        expect(screen.queryByLabelText(/Matching 2026 source rank/)).not.toBeInTheDocument();
        expect(screen.getByRole('link',{name:'Next'})).toHaveAttribute('href','/ipu-btech-historical-ranks?page=2');
    });
    it('uses only the selected rank basis and a local comparison, preserving exact official links',async()=>{
        render(await IpuBtechPage({searchParams:Promise.resolve({round:'3',category:'OPNOHS',q:'Bhagwan Parshuram Computer Science'})}));
        const source=screen.getByText('Source serial 1 · OPNOHS · PDF page 1').closest('li')!;
        const rank=screen.getByLabelText(/Matching 2026 source rank/);
        expect(rank).toBeDisabled();
        fireEvent.click(screen.getByLabelText(/I have verified the exact 2026/));
        expect(rank).not.toBeDisabled();
        fireEvent.change(rank,{target:{value:'189382'}});
        expect(within(source).getByText(/At or ahead of the printed historical Max Rank/)).toBeInTheDocument();
        fireEvent.change(rank,{target:{value:'189383'}});
        expect(within(source).getByText(/Behind the printed historical Max Rank/)).toBeInTheDocument();
        expect(within(source).getByRole('link',{name:/Verify PDF page 1/})).toHaveAttribute('href',expect.stringMatching(/^https:\/\/cdnbbsr\.s3waas\.gov\.in\/.*\.pdf#page=1$/));
        fireEvent.click(screen.getByRole('button',{name:'Clear rank'}));
        expect(rank).toHaveValue('');
        expect(rank).toBeDisabled();
        expect((await generateMetadata({searchParams:Promise.resolve({category:'OPNOHS'})})).robots).toMatchObject({index:false});
    });
    it('shows annotated/reversed values with no numerical comparison',async()=>{
        render(await IpuBtechPage({searchParams:Promise.resolve({round:'3',category:'OPDFHS'})}));
        const source=screen.getByText(/Source serial 13 · OPDFHS/).closest('li')!;
        expect(within(source).getByText(/No ordinary rank comparison for this cell/)).toBeInTheDocument();
        expect(within(source).getByText('14,79,247')).toBeInTheDocument();
        expect(within(source).getByText('9,36,679')).toBeInTheDocument();
        fireEvent.click(screen.getByLabelText(/I have verified the exact 2026/));
        fireEvent.change(screen.getByLabelText(/Matching 2026 source rank/),{target:{value:'80000'}});
        expect(within(source).queryByText(/At or ahead of the printed historical Max Rank/)).not.toBeInTheDocument();
        expect(within(source).queryByText(/Behind the printed historical Max Rank/)).not.toBeInTheDocument();
    });
});
