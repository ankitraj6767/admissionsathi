// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach,describe,expect,it,vi } from 'vitest';
const mock=vi.hoisted(()=>({actor:vi.fn(),read:vi.fn(),revoke:vi.fn(),refresh:vi.fn()}));
vi.mock('@/lib/auth/session',()=>({requireAuthPage:mock.actor}));
vi.mock('@/db/repositories/owner-comparison-share.repository',()=>({readOwnerComparisonSharePage:mock.read}));
vi.mock('@/actions/owner-comparison-share.actions',()=>({revokeMyComparisonRecordAction:mock.revoke}));
vi.mock('next/navigation',()=>({useRouter:()=>({refresh:mock.refresh,prefetch:vi.fn()})}));
import ComparisonSharesPage from '@/app/(public)/dashboard/comparison-shares/page';
import { OwnerShareRevoke } from '@/components/dashboard/owner-share-revoke';
const id='507f1f77bcf86cd799439012',expiry='2030-01-01T00:00:00.000Z';
beforeEach(()=>{
    vi.resetAllMocks();mock.actor.mockResolvedValue({id:'owner'});mock.read.mockResolvedValue({items:[],hasNext:false});
    mock.revoke.mockResolvedValue({ok:true,data:null});
});
describe('owned expiring share history UI',()=>{
    it('shows actual distinct lifecycle labels, active-only control, no share tokens or IDs in links',async()=>{
        mock.read.mockResolvedValue({items:[
            {id,collegeSlugs:['first','second'],status:'active',expiresAt:expiry},
            {id:'expired',collegeSlugs:['third'],status:'expired',expiresAt:expiry},
            {id:'revoked',collegeSlugs:['fourth'],status:'revoked',revokedAt:expiry},
            {id:'legacy',collegeSlugs:['fifth'],status:'legacy'},
            {id:'unconfirmed',collegeSlugs:[],status:'unconfirmed'},
        ],hasNext:true});
        const {container}=render(await ComparisonSharesPage({searchParams:Promise.resolve({page:'2'})}));
        expect(mock.read).toHaveBeenCalledWith('owner',2);
        expect(screen.getByText('Expiring link active at load')).toBeInTheDocument();
        expect(screen.getByText('Expired')).toBeInTheDocument();expect(screen.getByText('Revoked')).toBeInTheDocument();
        expect(screen.getByText('Legacy link — not manageable here')).toBeInTheDocument();
        expect(screen.getByText('Link state unconfirmed')).toBeInTheDocument();
        expect(screen.getAllByRole('button',{name:'Revoke expiring link'})).toHaveLength(1);
        expect(screen.getByText(/not private or revocable/)).toBeInTheDocument();
        const nav=screen.getByRole('navigation',{name:'Comparison share pages'});
        expect(within(nav).getByRole('link',{name:'Older page'})).toHaveAttribute('href','/dashboard/comparison-shares?page=3');
        expect(within(nav).getByRole('link',{name:'Newer page'})).toHaveAttribute('href','/dashboard/comparison-shares');
        for(const a of container.querySelectorAll('a'))expect(a.href).not.toContain(id);
    });
    it('distinguishes healthy empty from unavailable current page and retries',async()=>{
        const {rerender}=render(await ComparisonSharesPage());
        expect(screen.getByRole('heading',{name:'No recorded account share links'})).toBeInTheDocument();
        mock.read.mockRejectedValueOnce(new Error('private DB failure'));
        rerender(await ComparisonSharesPage({searchParams:Promise.resolve({page:'5'})}));
        expect(screen.getByRole('heading',{name:'Could not load your comparison shares'})).toBeInTheDocument();
        expect(screen.queryByText('No recorded account share links')).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button',{name:'Retry loading'}));
        expect(mock.refresh).toHaveBeenCalledOnce();
    });
    it('requires explicit confirmation; stale expiry blocks and failed revocation refreshes only by choice',async()=>{
        const {rerender}=render(<OwnerShareRevoke recordId={id} expiresAt={expiry}/>);
        fireEvent.click(screen.getByRole('button',{name:'Revoke expiring link'}));
        expect(mock.revoke).not.toHaveBeenCalled();
        const changed='2030-02-01T00:00:00.000Z';
        rerender(<OwnerShareRevoke recordId={id} expiresAt={changed}/>);
        expect(screen.getByRole('button',{name:'Confirm revocation'})).toBeDisabled();
        fireEvent.click(screen.getByRole('button',{name:'Keep link'}));
        fireEvent.click(screen.getByRole('button',{name:'Revoke expiring link'}));
        mock.revoke.mockResolvedValueOnce({ok:false,error:'Record changed'});
        await act(async()=>fireEvent.click(screen.getByRole('button',{name:'Confirm revocation'})));
        expect(screen.getByRole('alert')).toHaveTextContent('Record changed');
        expect(mock.refresh).not.toHaveBeenCalled();
        await act(async()=>fireEvent.click(screen.getByRole('button',{name:'Confirm revocation'})));
        expect(mock.revoke).toHaveBeenLastCalledWith({recordId:id,expectedExpiry:changed});
        expect(screen.getByRole('status')).toHaveTextContent('Expiring link revoked');
        expect(mock.refresh).toHaveBeenCalledOnce();
    });
});
