// @vitest-environment jsdom
import {render,screen} from '@testing-library/react';
import {describe,expect,it,vi,beforeEach} from 'vitest';
const data=vi.hoisted(()=>({read:vi.fn(),related:vi.fn().mockResolvedValue([{_id:'0001',slug:'another',title:'Related material'}]),connection:vi.fn().mockResolvedValue(undefined)}));
vi.mock('next/server',()=>({connection:data.connection}));
vi.mock('@/db/repositories/content.repository',()=>({getResourceBySlug:data.read,listResourceLinks:data.related,listResources:vi.fn()}));
vi.mock('@/db/repositories/exam.repository',()=>({listFeaturedExams:vi.fn()}));
vi.mock('@/lib/cache',()=>({cached:(fn:unknown)=>fn,CACHE_TAGS:{resources:'resources',exams:'exams'},CACHE_TTL:{medium:100,long:100}}));
vi.mock('@/components/shared/page-header',()=>({PageHeader:({title,actions}:{title:string;actions:React.ReactNode})=><header><h1>{title}</h1>{actions}</header>}));
vi.mock('@/lib/seo/json-ld',()=>({JsonLd:()=>null,buildBreadcrumbJsonLd:()=>({})}));
import { markReadFailure } from '@/lib/db-read-context';
import { ResourceDetail } from '@/components/resources/resource-detail';
const fixture={_id:'abcdef',title:'Study material',slug:'study-material',type:'guide',status:'published',isDeleted:false,description:'Public description',contentHtml:'<p>PRIVATE-BODY-CANARY</p>',fileUrl:'https://issuer.example/PRIVATE-FILE.pdf',externalUrl:'https://issuer.example/PRIVATE-LINK',videoUrl:'https://youtu.be/dQw4w9WgXcQ'};
const page=()=>ResourceDetail({slug:fixture.slug,basePath:'/resources'});
describe('public resource material',()=>{
    beforeEach(()=>{vi.clearAllMocks();});
    it.each([{isFree:true,requiresLogin:true},{isFree:false,requiresLogin:false},{isFree:true}])('never renders gated or unknown material destinations/body %#',async(flags)=>{
        data.read.mockResolvedValue({...fixture,...flags});
        const {container}=render(await page());
        expect(data.connection).toHaveBeenCalled();
        for(const marker of ['PRIVATE-BODY-CANARY','PRIVATE-FILE','PRIVATE-LINK','dQw4w9WgXcQ'])expect(container.innerHTML).not.toContain(marker);
        expect(container.querySelector('iframe,video')).toBeNull();
        if(flags.requiresLogin===true)expect(screen.getByRole('link',{name:'Continue to resource access'}).getAttribute('href')).toBe('/resource-access/study-material');
        if(flags.isFree===false)expect(screen.getByText(/Paid · price not confirmed/)).toBeTruthy();
    });
    it('does not disclose material when the database read is unhealthy, and preserves typed route identity',async()=>{
        data.read.mockImplementationOnce(async()=>{markReadFailure();return {...fixture,isFree:true,requiresLogin:false};});
        const {container}=render(await page());
        expect(screen.getByRole('heading',{name:'Resource temporarily unavailable'})).toBeTruthy();
        expect(container.innerHTML).not.toContain('PRIVATE-BODY-CANARY');
        data.read.mockResolvedValue({...fixture,isFree:true,requiresLogin:false});
        await expect(ResourceDetail({slug:fixture.slug,basePath:'/mock-tests'})).rejects.toThrow();
    });
    it('shows known public material and safe canonical links, without arbitrary iframe',async()=>{
        data.read.mockResolvedValue({...fixture,isFree:true,requiresLogin:false,videoUrl:'https://arbitrary.example/tracker'});
        const {container}=render(await page());
        expect(screen.getByText('PRIVATE-BODY-CANARY')).toBeTruthy();
        expect(screen.getByRole('link',{name:/Open file/}).getAttribute('href')).toBe(fixture.fileUrl);
        expect(screen.getByRole('link',{name:'Related material'}).getAttribute('href')).toBe('/guides/another');
        expect(container.querySelector('iframe')).toBeNull();
        expect(screen.getByText(/cannot be safely displayed/)).toBeTruthy();
    });
    it('only embeds canonical provider URLs and direct video as native media',async()=>{
        data.read.mockResolvedValue({...fixture,isFree:true,requiresLogin:false});
        const first=render(await page());
        const iframe=first.container.querySelector('iframe')!;
        expect(iframe.getAttribute('src')).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
        expect(iframe.getAttribute('referrerpolicy')).toBe('no-referrer');
        first.unmount();
        data.read.mockResolvedValue({...fixture,isFree:true,requiresLogin:false,videoUrl:'https://issuer.example/video.mp4'});
        const second=render(await page());
        expect(second.container.querySelector('video')?.getAttribute('src')).toBe('https://issuer.example/video.mp4');
        expect(second.container.querySelector('iframe')).toBeNull();
    });
});
