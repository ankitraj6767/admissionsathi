import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderToPipeableStream } from 'react-dom/server';
import { PassThrough } from 'node:stream';
const mock = vi.hoisted(() => ({ guard: vi.fn(), compare: vi.fn() }));
vi.mock('@/lib/auth/session',()=>({requirePermissionPage:mock.guard}));
vi.mock('@/services/admin/nmc-pg-reference-review.service',()=>({getNmcReferenceReview:mock.compare}));
vi.mock('next/navigation',()=>({redirect:()=>{throw new Error('FORBIDDEN')}}));
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({children,href,...rest}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href} {...rest}>{children}</a>}));
import NmcReferenceReviewPage, { metadata } from '@/app/admin/programmes/coverage/nmc-pg/page';
const actor={roles:['super_admin'],permissions:['college.read','college.update','course.read']};
beforeEach(()=>{vi.resetAllMocks();mock.guard.mockResolvedValue(actor);mock.compare.mockResolvedValue(null);});
async function render(tree:React.ReactNode){
    let html='';const out=new PassThrough();out.on('data',chunk=>html+=chunk.toString());
    await new Promise<void>((resolve,reject)=>{
        out.on('end',resolve);out.on('error',reject);
        const stream=renderToPipeableStream(<html><body>{tree}</body></html>,{onAllReady(){stream.pipe(out)},onError:reject});
    });return html;
}
describe('NMC reference review page',()=>{
    it('source-only default is authorized, bounded and never touches the optional DB comparison',async()=>{
        const html=await render(await NmcReferenceReviewPage({searchParams:Promise.resolve({})}));
        expect(mock.guard).toHaveBeenCalledExactlyOnceWith('college.read');
        expect(metadata.robots).toEqual({index:false,follow:false});
        expect(mock.compare).not.toHaveBeenCalled();
        expect(html).toContain('105');
        expect(html).toContain('No database comparison was run');
        expect(html).toContain('Separate public source explorer');
        expect(html).toContain('Regulator-approved intake');
        expect(html).toContain('import-nmc-pg-programme-references.mjs --database=admissionssathi');
        expect(html).not.toContain('--apply');
        expect(html).not.toContain('Stored documents in this source edition');
    });
    it('explicit comparison remains unavailable instead of inferring missing when read fails',async()=>{
        const html=await render(await NmcReferenceReviewPage({searchParams:Promise.resolve({check:'1'})}));
        expect(mock.compare).toHaveBeenCalledExactlyOnceWith(actor);
        expect(html).toContain('Database comparison unavailable');
        expect(html).not.toContain('Stored documents in this source edition');
    });
    it('denies before starting comparison without existing coverage permissions',async()=>{
        mock.guard.mockResolvedValue({...actor,permissions:['college.read','course.read']});
        await expect(NmcReferenceReviewPage({searchParams:Promise.resolve({check:'1'})})).rejects.toThrow('FORBIDDEN');
        expect(mock.compare).not.toHaveBeenCalled();
    });
});
