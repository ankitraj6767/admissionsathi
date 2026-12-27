import {renderToStaticMarkup} from 'react-dom/server';
import {describe,expect,it,vi} from 'vitest';
import Page from '@/app/admin/catalogue-quality/ugc-intake/page';
import {getUgcIntakeSourceReview,makeUgcIntakePreview} from '@/lib/admin/ugc-intake-preview';
import {getUgcRegistrySourceRows} from '@/lib/ugc-registry-data';
const {preview}=vi.hoisted(()=>({preview:vi.fn()}));
vi.mock('@/lib/auth/session',()=>({requirePermissionPage:async()=>({permissions:['college.read','college.create']})}));
vi.mock('@/services/admin/ugc-intake-preview.service',()=>({getUgcIntakePreview:preview}));
vi.mock('@/components/admin/admin-page-header',()=>({AdminPageHeader:()=>null}));
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children,...props}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href} {...props}>{children}</a>}));
const selected=getUgcRegistrySourceRows().map(r=>getUgcIntakeSourceReview(r.kind,r.sourceId)).find(r=>r?.candidate)!;
describe('admin exact source handoff',()=>{
  it('provides only source tuple and digest in an offline selector command; no write controls',async()=>{
    const report=makeUgcIntakePreview(selected,null);
    preview.mockResolvedValue(report);
    const html=renderToStaticMarkup(await Page({searchParams:Promise.resolve({sourceKind:selected.row.kind,sourceId:selected.row.sourceId})}));
    expect(html).toContain(report.handoff.sourceDigest);
    expect(html).toContain('--validate-only --source-kind='+selected.row.kind+' --source-id='+selected.row.sourceId);
    expect(html).toContain('Canonical collision checks unavailable');
    expect(html).toContain('The selector rejects apply');
    expect(html).not.toContain('--apply');
    expect(html).not.toContain('MONGODB_URI');
    expect(html).not.toContain('Create draft');
  });
});
