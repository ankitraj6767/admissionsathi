// @vitest-environment jsdom
import {cleanup,render,screen} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import Page,{generateMetadata} from '@/app/(public)/official-exam-catalogue/[slug]/page';
import Catalogue from '@/app/(public)/official-exam-catalogue/page';
import {getOfficialExamDetail,officialExamDetailHref} from '@/lib/official-exam-detail';
import {getOfficialExamCatalogueRecords,OFFICIAL_EXAM_COUNTS} from '@/lib/official-exam-catalogue';
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href}>{children}</a>}));
vi.mock('@/components/shared/page-header',()=>({PageHeader:({title}:{title:string})=><h1>{title}</h1>}));
vi.mock('next/navigation',()=>({notFound:()=>{throw Error('NOT_FOUND');}}));
afterEach(cleanup);
describe('source-only examination detail',()=>{
    it('resolves every distinct reviewed family to its own exact source-only detail URL',()=>{
        const rows=getOfficialExamCatalogueRecords();
        expect(rows).toHaveLength(OFFICIAL_EXAM_COUNTS.identities);
        const urls=rows.map(row=>{
            expect(getOfficialExamDetail(row.slug)).toBe(row);
            const href=officialExamDetailHref(row.slug);
            expect(href).toBe('/official-exam-catalogue/'+row.slug);
            return href;
        });
        expect(new Set(urls).size).toBe(rows.length);
    });

    it('accepts exact manifest slugs only and rejects guesses, case/escape/path variants and prototype keys',async()=>{
        expect(getOfficialExamDetail('karnataka-ugcet')?.shortName).toBe('Karnataka UGCET');
        for(const slug of ['KCET','kcet','Karnataka-ugcet','karnataka-ugcet/','%6barnataka-ugcet','__proto__','constructor','https://example.com',[],null]){
            expect(getOfficialExamDetail(slug)).toBeUndefined();expect(officialExamDetailHref(slug)).toBeUndefined();
        }
        await expect(Page({params:Promise.resolve({slug:'kcet'})})).rejects.toThrow('NOT_FOUND');
        expect((await generateMetadata({params:Promise.resolve({slug:'kcet'})})).robots).toMatchObject({index:false});
    });
    it('renders exact source evidence and data gaps, not canonical admission/eligibility or fabricated links',async()=>{
        const props={params:Promise.resolve({slug:'karnataka-ugcet'})};
        const {container}=render(await Page(props));
        expect(screen.getByRole('heading',{name:'Karnataka Undergraduate Common Entrance Test'})).toBeInTheDocument();
        expect(screen.getByRole('heading',{name:'Issuer timeline'})).toBeInTheDocument();
        expect(screen.getByText(/not a canonical exam profile/)).toBeInTheDocument();
        expect(screen.getAllByRole('link',{name:/Official date notice/})).toHaveLength(2);
        expect(container.querySelector('a[href^="/exams/"],a[href^="/colleges/"],a[href^="/courses/"]')).toBeNull();
        for(const link of container.querySelectorAll('a[href^="https:"]')){
            expect(link).toHaveAttribute('rel','noopener noreferrer');
        }
        const m=await generateMetadata(props);expect(m.robots).toMatchObject({index:false,follow:true});expect(m.alternates?.canonical).toBe('/official-exam-catalogue/karnataka-ugcet');
    });
    it('keeps the one exact retired duplicate bookmark usable with a canonical source href',async()=>{
        const legacy='dpu-gbsrc-entrance';
        expect(getOfficialExamDetail(legacy)?.slug).toBe('dpu-aie-test');
        expect(officialExamDetailHref(legacy)).toBe('/official-exam-catalogue/dpu-aie-test');
        expect(getOfficialExamDetail('DPU-GBSRC-ENTRANCE')).toBeUndefined();
        const props={params:Promise.resolve({slug:legacy})};
        render(await Page(props));
        expect(screen.getByRole('heading',{name:'DPU All India Entrance Test'})).toBeInTheDocument();
        expect(screen.getByRole('link',{name:'All dates for this exam'})).toHaveAttribute('href','/official-exam-calendar?exam=dpu-aie-test');
        expect((await generateMetadata(props)).alternates?.canonical).toBe('/official-exam-catalogue/dpu-aie-test');
    });
    it('links exact source cards to matching detail routes; no raw query propagation',async()=>{
        render(await Catalogue({searchParams:Promise.resolve({q:'KCET',level:'State',category:'Engineering',year:'2026'})}));
        expect(screen.getByRole('link',{name:/View source record for Karnataka UGCET/})).toHaveAttribute('href','/official-exam-catalogue/karnataka-ugcet');
    });
});
