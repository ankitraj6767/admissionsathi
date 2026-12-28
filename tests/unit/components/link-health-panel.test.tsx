// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const m=vi.hoisted(()=>({scan:vi.fn(),refresh:vi.fn()}));
vi.mock('@/actions/admin/seo.actions',()=>({rescanLinkHealthAction:m.scan}));
vi.mock('next/navigation',()=>({useRouter:()=>({refresh:m.refresh})}));
import {LinkHealthPanel} from '@/components/admin/link-health-panel';
const report={scannedAt:'2026-12-26T10:00:00.000Z',internalChecked:5,externalSkipped:2,brokenCount:0,broken:[],truncated:false};
describe('truthful link diagnostic scope',()=>{
    beforeEach(()=>vi.resetAllMocks());
    it.each([false,true])('does not certify live availability, even with zero flagged and truncated=%s',truncated=>{
        render(<LinkHealthPanel report={{...report,truncated}}/>);
        expect(screen.getByText(/No link issues were flagged/)).toHaveTextContent('does not verify live page availability');
        expect(screen.queryByText(/Every internal link resolves/)).not.toBeInTheDocument();
        if(truncated)expect(screen.getByText(/record cap/)).toBeVisible();
    });
    it('reports no check performed and shows bounded result count',()=>{
        const {rerender}=render(<LinkHealthPanel report={{...report,internalChecked:0}}/>);
        expect(screen.getByText(/No internal links were checked/)).toBeVisible();
        rerender(<LinkHealthPanel report={{...report,brokenCount:250,broken:[{href:'/missing',sourceType:'article',sourceLabel:'Synthetic',editHref:'/admin/articles/fixture'}]}}/>);
        expect(screen.getByText('Showing the first 1 of 250 flagged links.')).toBeVisible();
    });
    it.each(['typed','transport'])('retains previous diagnostic and announces %s rescan failure',async kind=>{
        if(kind==='typed')m.scan.mockResolvedValue({ok:false,error:'Unavailable',code:'INTERNAL'});
        else m.scan.mockRejectedValue(new Error('Lost response'));
        render(<LinkHealthPanel report={report}/>);
        fireEvent.click(screen.getByRole('button',{name:'Rescan'}));
        expect(await screen.findByRole('alert')).toHaveTextContent('displayed report is the previous scan');
        expect(m.refresh).not.toHaveBeenCalled();
    });
    it('refreshes on confirmed successful rescan',async()=>{
        m.scan.mockResolvedValue({ok:true,data:{broken:0,internalChecked:5},message:'New scan complete'});
        render(<LinkHealthPanel report={report}/>);
        fireEvent.click(screen.getByRole('button',{name:'Rescan'}));
        expect(await screen.findByRole('status')).toHaveTextContent('New scan complete');
        expect(m.refresh).toHaveBeenCalledTimes(1);
    });
});
