// @vitest-environment jsdom
import {render,screen} from '@testing-library/react';
import {describe,expect,it,vi,beforeEach} from 'vitest';
const mocks=vi.hoisted(()=>({actor:vi.fn(),read:vi.fn(),redirect:vi.fn((path:string)=>{throw new Error('redirect:'+path);}),notFound:vi.fn(()=>{throw new Error('not-found');})}));
vi.mock('next/navigation',()=>({redirect:mocks.redirect,notFound:mocks.notFound}));
vi.mock('@/lib/auth/session',()=>({getCurrentActor:mocks.actor}));
vi.mock('@/db/repositories/content.repository',()=>({getResourceBySlug:mocks.read,listResources:vi.fn()}));
vi.mock('@/db/repositories/exam.repository',()=>({listFeaturedExams:vi.fn()}));
vi.mock('@/lib/cache',()=>({cached:(fn:unknown)=>fn,CACHE_TAGS:{resources:'resources',exams:'exams'},CACHE_TTL:{medium:100,long:100}}));
vi.mock('@/components/shared/page-header',()=>({PageHeader:({title,actions}:{title:string;actions:React.ReactNode})=><header><h1>{title}</h1>{actions}</header>}));
import { markReadFailure } from '@/lib/db-read-context';
import ResourceAccessPage,{dynamic,revalidate,metadata} from '@/app/(public)/resource-access/[slug]/page';
const fixture={title:'Private material',type:'guide',status:'published',isDeleted:false,slug:'study-material',isFree:true,requiresLogin:true,contentHtml:'<p>PROTECTED-BODY</p>',fileUrl:'https://issuer.example/PROTECTED.pdf'};
describe('dynamic, signed-in-only material route',()=>{
    beforeEach(()=>{vi.clearAllMocks();mocks.actor.mockResolvedValue(null);mocks.read.mockResolvedValue(fixture);});
    const page=(slug=fixture.slug)=>ResourceAccessPage({params:Promise.resolve({slug})});
    it('uses a live actor before any catalogue read and does not cache or index the page',async()=>{
        expect(dynamic).toBe('force-dynamic');expect(revalidate).toBe(0);expect(metadata.robots).toMatchObject({index:false,follow:false});
        await expect(page()).rejects.toThrow('redirect:/login?callbackUrl=%2Fresource-access%2Fstudy-material');
        expect(mocks.read).not.toHaveBeenCalled();
        await expect(page('../admin')).rejects.toThrow('not-found');
    });
    it('renders free login-only content for an active actor and canonical return path',async()=>{
        mocks.actor.mockResolvedValue({id:'active-user'});
        render(await page());
        expect(screen.getByText('PROTECTED-BODY')).toBeTruthy();
        expect(screen.getByRole('link',{name:/Open file/}).getAttribute('href')).toBe(fixture.fileUrl);
        expect(screen.getByRole('link',{name:'Return to resource details'}).getAttribute('href')).toBe('/guides/study-material');
    });
    it.each([{isFree:false,requiresLogin:true},{isFree:false,requiresLogin:false},{isFree:true,requiresLogin:undefined},{isFree:true,requiresLogin:true,officialReference:{sourceId:'known'}},{isFree:true,requiresLogin:true,officialReference:null}])('does not grant paid or unknown entitlement even when signed in %#',async(flags)=>{
        mocks.actor.mockResolvedValue({id:'active-user'});mocks.read.mockResolvedValue({...fixture,...flags});
        const {container}=render(await page());
        expect(screen.getByRole('heading',{name:'Resource unavailable'})).toBeTruthy();
        expect(container.innerHTML).not.toContain('PROTECTED');
    });
    it('does not publish partial or stale material if a live read is unhealthy',async()=>{
        mocks.actor.mockResolvedValue({id:'active-user'});
        mocks.read.mockImplementationOnce(async()=>{markReadFailure();return fixture;});
        const {container}=render(await page());
        expect(screen.getByRole('heading',{name:'Resource temporarily unavailable'})).toBeTruthy();
        expect(container.innerHTML).not.toContain('PROTECTED');
    });
    it('rechecks resource identity and access flags, and never exposes missing unpublished lookups',async()=>{
        mocks.actor.mockResolvedValue({id:'active-user'});
        mocks.read.mockResolvedValue({...fixture,requiresLogin:false});
        await expect(page()).rejects.toThrow('redirect:/guides/study-material');
        mocks.read.mockResolvedValue(null);
        await expect(page()).rejects.toThrow('not-found');
        mocks.read.mockResolvedValue({...fixture,slug:'different'});
        await expect(page()).rejects.toThrow('not-found');
        mocks.read.mockResolvedValue({...fixture,status:'draft'});
        await expect(page()).rejects.toThrow('not-found');
        mocks.read.mockResolvedValue({...fixture,isDeleted:true});
        await expect(page()).rejects.toThrow('not-found');
    });
});
