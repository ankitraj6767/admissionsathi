import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks=vi.hoisted(()=>({guard:vi.fn(),connect:vi.fn(),find:vi.fn(),count:vi.fn()}));
vi.mock('@/lib/auth/session',()=>({requirePermissionPage:mocks.guard}));
vi.mock('@/db/connect',()=>({connectToDatabase:mocks.connect}));
vi.mock('@/db/models/college.model',()=>({CollegeCourse:{find:mocks.find,countDocuments:mocks.count}}));
vi.mock('@/components/admin/admin-page-header',()=>({AdminPageHeader:()=> <h1>Programme evidence</h1>}));
vi.mock('@/components/ui/intent-link',()=>({
    IntentLink:({href,children,...props}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href} {...props}>{children}</a>,
}));
import AdminProgrammesPage from '@/app/admin/programmes/page';
import {listProgrammeEvidence,parseProgrammeReviewQuery,programmeReviewHref,type ProgrammeReviewQuery} from '@/services/admin/programme-evidence.service';
import type {SessionActor} from '@/lib/auth/rbac';
const actor:SessionActor={id:'0123456789abcdef01234567',name:'Reader',email:'reader@example.invalid',roles:['college_manager'],permissions:['college.read']};
beforeEach(()=>{vi.resetAllMocks();mocks.guard.mockResolvedValue(actor);mocks.connect.mockResolvedValue(undefined);});
async function render(params:Record<string,string|string[]|undefined>={}){
    return renderToStaticMarkup(await AdminProgrammesPage({searchParams:Promise.resolve(params)}));
}
describe('exact programme review filters',()=>{
    it('retains valid deliberate all and canonical pagination, only omits absent filters',()=>{
        expect(parseProgrammeReviewQuery({})).toEqual({q:'',college:'',admission:'all',status:'active',page:1});
        const query=parseProgrammeReviewQuery({q:' research ',college:'exact-college',status:'all',admission:'unknown',page:'2'})!;
        expect(query).toEqual({q:'research',college:'exact-college',status:'all',admission:'unknown',page:2});
        expect(programmeReviewHref(query,{page:3})).toBe('/admin/programmes?q=research&college=exact-college&status=all&admission=unknown&page=3');
    });
    it('rejects malformed/repeated scopes before connecting to the service database',async()=>{
        for(const raw of [
            {college:['exact-college','other']},{college:''},{college:'wrong college'},{admission:['open','closed']},
            {admission:'bogus'},{admission:''},{status:['active','all']},{status:'bogus'},{status:''},
            {q:['a','b']},{q:'x'.repeat(101)},{page:'0'},{page:'1001'},{page:'1e2'},{page:'01'},{page:''},
        ]) {
            expect(parseProgrammeReviewQuery(raw)).toBeNull();
            await expect(listProgrammeEvidence(actor,parseProgrammeReviewQuery(raw))).rejects.toMatchObject({code:'CONFLICT'});
        }
        const forged={...parseProgrammeReviewQuery({})!,college:['exact-college']} as unknown as ProgrammeReviewQuery;
        await expect(listProgrammeEvidence(actor,forged)).rejects.toMatchObject({code:'CONFLICT'});
        expect(mocks.connect).not.toHaveBeenCalled();
        expect(mocks.find).not.toHaveBeenCalled();
        expect(mocks.count).not.toHaveBeenCalled();
    });
    it('requires permission before invalid scope handling',async()=>{
        await expect(listProgrammeEvidence({...actor,permissions:[]},null)).rejects.toMatchObject({code:'FORBIDDEN'});
        mocks.guard.mockRejectedValueOnce(new Error('Forbidden'));
        await expect(render({college:['exact-college','other']})).rejects.toThrow('Forbidden');
        expect(mocks.connect).not.toHaveBeenCalled();
    });
    it('shows explicit error and reset, not an unfiltered list, for invalid URL scope',async()=>{
        const html=await render({college:['exact-college','other']});
        expect(mocks.guard).toHaveBeenCalledExactlyOnceWith('college.read');
        expect(html).toContain('Invalid programme review filters');
        expect(html).toContain('No programme records were read');
        expect(html).toContain('Reset filters');
        expect(html).not.toContain('matching records');
        expect(mocks.connect).not.toHaveBeenCalled();
        expect(mocks.find).not.toHaveBeenCalled();
    });
});
