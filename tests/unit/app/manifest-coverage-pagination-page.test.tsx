import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock=vi.hoisted(()=>({ guard:vi.fn(), report:vi.fn() }));
vi.mock('@/lib/auth/session',()=>({requirePermissionPage:mock.guard}));
vi.mock('@/services/admin/manifest-coverage.service',()=>({getManifestCoverage:mock.report}));
vi.mock('next/navigation',()=>({redirect:()=>{throw new Error('FORBIDDEN')}}));
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children,...rest}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href} {...rest}>{children}</a>}));
import ManifestCoveragePage from '@/app/admin/catalogue-quality/coverage/page';
import { MANIFEST_COHORTS, MANIFEST_TOTAL, buildManifestCoverage } from '@/lib/admin/manifest-coverage';
const actor={roles:['super_admin'],permissions:['college.read','college.update','ranking.manage']};
const render = async (query:Record<string,string|string[]|undefined>={})=>renderToStaticMarkup(await ManifestCoveragePage({searchParams:Promise.resolve(query)}));
const sourceCards = (html:string)=>(html.match(/Reviewed issuer website/g)??[]).length;
beforeEach(()=>{vi.resetAllMocks();mock.guard.mockResolvedValue(actor);mock.report.mockResolvedValue(null)});
describe('manifest coverage server pagination',()=>{
    it('default source-only page renders at most 24 complete cards and all cohort summaries, no DB read',async()=>{
        const html=await render();
        expect(mock.guard).toHaveBeenCalledExactlyOnceWith('college.read');
        expect(mock.report).not.toHaveBeenCalled();
        expect(sourceCards(html)).toBe(Math.min(24,MANIFEST_COHORTS[0].sources.length));
        expect(html).toContain(MANIFEST_TOTAL.toLocaleString('en-IN')+' staged source identity rows');
        expect(html).toContain('no database comparison was run');
        for(const cohort of MANIFEST_COHORTS)expect(html).toContain(cohort.label);
    });
    it('checked filtered page preserves global counts, explicit check, and exact current page card order',async()=>{
        const cohort=MANIFEST_COHORTS.find(item=>item.sources.length>24)!;
        const report=buildManifestCoverage([],[]);
        mock.report.mockResolvedValue(report);
        const html=await render({cohort:cohort.key,page:'2',check:'1'});
        expect(mock.report).toHaveBeenCalledExactlyOnceWith(actor);
        expect(sourceCards(html)).toBe(Math.min(24,cohort.sources.length-24));
        expect(html).toContain('Comparison totals above always cover all source cohorts');
        expect(html).toContain('Close database comparison');
        expect(html).toContain('check=1');
        expect(html).toContain(cohort.sources[24].institution.sourceId);
        expect(html).not.toContain(cohort.sources[0].institution.sourceId);
        expect(html).toContain(MANIFEST_TOTAL.toLocaleString('en-IN'));
    });
    it('does not infer missing counts when a checked report is partial or unavailable',async()=>{
        const report=buildManifestCoverage([],[]);
        mock.report.mockResolvedValue({...report,cohorts:report.cohorts.slice(1)});
        const html=await render({check:'1'});
        expect(html).toContain('Comparison unavailable');
        expect(html).toContain('No existing, missing or conflict counts are inferred');
        expect(html).not.toContain('No exact identity found');
    });
    it('denies insufficient coverage permissions before reading database',async()=>{
        mock.guard.mockResolvedValue({...actor,permissions:['college.read']});
        await expect(render({check:'1'})).rejects.toThrow('FORBIDDEN');
        expect(mock.report).not.toHaveBeenCalled();
    });
});
