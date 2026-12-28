import { beforeEach, describe, expect, it, vi } from 'vitest';
const m=vi.hoisted(()=>{
    const state={html:'<a href="/missing-fixture-route">Broken</a>',failure:false,actor:true};
    const expire=vi.fn<(tag:string)=>void>();
    const revalidate=vi.fn();
    const connect=vi.fn();
    const cacheTagSet=new Set<string>();
    let value:unknown;
    let populated=false;
    const cached=(load:()=>Promise<unknown>,_key:string[],options:{tags:string[]})=>{
        options.tags.forEach(tag=>cacheTagSet.add(tag));
        return async()=>{if(!populated){value=await load();populated=true;}return value;};
    };
    expire.mockImplementation(tag=>{if(cacheTagSet.has(tag))populated=false;});
    const reset=()=>{populated=false;state.html='<a href="/missing-fixture-route">Broken</a>';state.failure=false;state.actor=true;};
    const model=(article=false)=>({find(){let selection='';return {select(fields:string){selection=fields;return this;},sort(){return this;},limit(){return this;},lean(){return this;},async exec(){if(state.failure)throw Error('Synthetic unavailable');return article&&selection!=='slug'?[{_id:'fixture',title:'Synthetic article',contentHtml:state.html}]:[];}};}});
    return{state,expire,revalidate,connect,cached,reset,model,cacheTagSet};
});
vi.mock('next/cache',()=>({unstable_cache:m.cached,updateTag:m.expire,revalidatePath:m.revalidate}));
vi.mock('next/server',()=>({after:vi.fn()}));
vi.mock('@/db/connect',()=>({connectToDatabase:m.connect}));
vi.mock('@/db/models/content.model',()=>({Article:m.model(true),NewsPost:m.model(),Resource:m.model()}));
vi.mock('@/db/models/site.model',()=>({NavigationItem:m.model(),Redirect:m.model(),StaticPage:m.model()}));
vi.mock('@/db/models/college.model',()=>({College:m.model()}));
vi.mock('@/db/models/course.model',()=>({Course:m.model(),CourseCategory:m.model()}));
vi.mock('@/db/models/exam.model',()=>({Exam:m.model()}));
vi.mock('@/db/models/predictor.model',()=>({Predictor:m.model()}));
vi.mock('@/db/models/finance.model',()=>({LoanProvider:m.model(),Scholarship:m.model()}));
vi.mock('@/db/models/counselling.model',()=>({Counsellor:m.model()}));
vi.mock('@/db/models/geo.model',()=>({State:m.model()}));
vi.mock('@/db/repositories/geo.repository',()=>({publicCitySlugsStrict:async()=>[]}));
vi.mock('@/lib/auth/session',async()=>{const {AuthorizationError}=await import('@/lib/auth/rbac');return {requirePermission:async(permission:string)=>{if(permission!=='seo.manage'||!m.state.actor)throw new AuthorizationError();}};});
import {getLinkHealthReport,LINK_HEALTH_CACHE_TAG} from '@/services/link-health.service';
import {rescanLinkHealthAction} from '@/actions/admin/seo.actions';
describe('link health exact report tag invalidation',()=>{
    beforeEach(()=>{m.reset();vi.clearAllMocks();vi.stubEnv('VERCEL','0');});
    it('expires the exact admin-only report and populates the same fresh result after editing',async()=>{
        expect(m.cacheTagSet).toEqual(new Set(['link-health']));
        expect((await getLinkHealthReport()).brokenCount).toBe(1);
        expect(m.connect).toHaveBeenCalledTimes(1);
        m.state.html='<a href="/colleges">Fixed</a>';
        expect((await getLinkHealthReport()).brokenCount).toBe(1);
        const action=await rescanLinkHealthAction();
        expect(action).toMatchObject({ok:true,data:{broken:0,internalChecked:1}});
        expect(m.expire).toHaveBeenCalledExactlyOnceWith(LINK_HEALTH_CACHE_TAG);
        expect(m.expire.mock.invocationCallOrder[0]).toBeLessThan(m.connect.mock.invocationCallOrder[1]);
        expect(m.revalidate).toHaveBeenCalledExactlyOnceWith('/admin/seo');
        expect((await getLinkHealthReport()).brokenCount).toBe(0);
        expect(m.connect).toHaveBeenCalledTimes(2);
    });
    it('denies unauthorized rescan before cache invalidation or model read',async()=>{
        m.state.actor=false;
        expect(await rescanLinkHealthAction()).toMatchObject({ok:false,code:'FORBIDDEN'});
        expect(m.expire).not.toHaveBeenCalled();expect(m.connect).not.toHaveBeenCalled();
    });
    it('does not certify a failed fresh read as a successful rescan',async()=>{
        await getLinkHealthReport();m.state.failure=true;
        expect(await rescanLinkHealthAction()).toMatchObject({ok:false,code:'INTERNAL'});
        expect(m.revalidate).not.toHaveBeenCalled();
    });
});
