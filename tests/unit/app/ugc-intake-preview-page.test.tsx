import {renderToStaticMarkup} from 'react-dom/server';
import {describe,expect,it,vi} from 'vitest';
import UgcIntakePage from '@/app/admin/catalogue-quality/ugc-intake/page';
const {actor,preview,redirect}=vi.hoisted(()=>({actor:vi.fn(async()=>({permissions:['college.read','college.create']})),preview:vi.fn(async()=>null),redirect:vi.fn((to:string)=>{throw new Error(to);})}));
vi.mock('@/lib/auth/session',()=>({requirePermissionPage:actor}));
vi.mock('@/services/admin/ugc-intake-preview.service',()=>({getUgcIntakePreview:preview}));
vi.mock('next/navigation',()=>({redirect}));
vi.mock('@/components/admin/admin-page-header',()=>({AdminPageHeader:()=>null}));
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children,...props}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href} {...props}>{children}</a>}));

describe('bounded read-only admin UGC intake navigation',()=>{
 it('renders only one bounded page and does not perform collision queries while browsing',async()=>{
    const html=renderToStaticMarkup(await UgcIntakePage({searchParams:Promise.resolve({})}));
    expect(html.match(/Review this source row/g)).toHaveLength(24);
    expect(html).toContain('page=2');
    expect(html).toContain('Source IDs identify records within this snapshot');
    expect(html).not.toContain('Create draft');
    expect(preview).not.toHaveBeenCalled();
 });
 it('preserves the bounded public-source search and forwards only the exact selected tuple',async()=>{
    const params={q:'College',kind:'college',page:'2',sourceKind:'college',sourceId:'ugc-college-2026-12-27-1'};
    const html=renderToStaticMarkup(await UgcIntakePage({searchParams:Promise.resolve(params)}));
    expect(html).toContain('q=College');
    expect(html).toContain('kind=college');
    expect(preview).toHaveBeenCalledWith({permissions:['college.read','college.create']},params.sourceKind,params.sourceId);
    expect(html).toContain('did not match a current source row');
 });
 it('denies read-only staff before searching or selecting',async()=>{
    actor.mockResolvedValueOnce({permissions:['college.read']});
    await expect(UgcIntakePage({searchParams:Promise.resolve({sourceKind:'college',sourceId:'id'})})).rejects.toThrow('/403');
    expect(preview).not.toHaveBeenCalled();
 });
});
