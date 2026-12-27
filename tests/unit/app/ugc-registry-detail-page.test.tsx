// @vitest-environment jsdom
import { cleanup,render,screen,within } from '@testing-library/react';
import { describe,expect,it,vi } from 'vitest';
import SourceInstitutionPage,{dynamic,generateMetadata} from '@/app/(public)/official-institution-catalogue/[kind]/[sourceId]/page';
import * as detailRoute from '@/app/(public)/official-institution-catalogue/[kind]/[sourceId]/page';
import CataloguePage from '@/app/(public)/official-institution-catalogue/page';
import { getUgcRegistrySourceRows,ugcRegistryDetailHref,ugcRegistryPage } from '@/lib/ugc-registry-data';
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href}>{children}</a>}));
vi.mock('next/form',()=>({default:({action,children}:React.FormHTMLAttributes<HTMLFormElement>)=><form action={action}>{children}</form>}));
vi.mock('@/lib/seo/json-ld',()=>({JsonLd:()=>null,buildBreadcrumbJsonLd:()=>({})}));
const rows=getUgcRegistrySourceRows();
describe('UGC detail route renders one on-demand source reference',()=>{
    it('shows exact college fields, explicit evidence gaps and no guessed profile',async()=>{
        const row=rows.find(r=>r.kind==='college')!;
        const props={params:Promise.resolve({kind:row.kind,sourceId:row.sourceId})};
        const {container}=render(await SourceInstitutionPage(props));
        expect(screen.getByRole('heading',{name:row.name,level:1})).toBeInTheDocument();
        expect(screen.getByText(row.address)).toBeInTheDocument();
        expect(screen.getByText(row.affiliation)).toBeInTheDocument();
        expect(screen.getAllByText('Not verified in this source record')).toHaveLength(8);
        expect(screen.getByRole('link',{name:'Check UGC listing'})).toHaveAttribute('href','https://www.ugc.gov.in/colleges');
        expect(container.querySelector('a[href^="/colleges/"]')).toBeNull();
        expect(container.textContent).not.toContain(rows.find(r=>r.name!==row.name&&r.name.length>70)!.name);
        expect(container.innerHTML.length).toBeLessThan(30000);
        const metadata=await generateMetadata(props);
        expect(metadata.robots).toMatchObject({index:false,follow:true});
        expect(metadata.alternates?.canonical).toBe(ugcRegistryDetailHref(row));
    });
    it('exact University of Hyderabad source row exposes existing 10 historical references without a canonical profile or current offerings',async()=>{
        const props={params:Promise.resolve({kind:'university',sourceId:'ugc-university-4'})};
        const {container}=render(await SourceInstitutionPage(props));
        expect(screen.getByRole('heading',{name:'University of Hyderabad',level:1})).toBeInTheDocument();
        expect(screen.getByText(/This is not an independently completed Admissionsathi college profile/)).toBeInTheDocument();
        const section=container.querySelector('#university-hyderabad-programme-references') as HTMLElement;
        expect(section).toBeInTheDocument();expect(section.querySelectorAll('details')).toHaveLength(10);
        expect(within(section).getByText(/Additional historical university-issued references, reviewed independently of the UGC listing above/)).toBeInTheDocument();
        expect(within(section).getByText(/3 exact catalogue degree candidates; 7 distinct awards not mapped/)).toBeInTheDocument();
        const general=within(section).getByText('MBA (General)').closest('details')!;general.open=true;
        expect(within(general).getByText('One of CAT 2025, MAT 2025 or CMAT 2026 for shortlisting')).toBeInTheDocument();
        expect(within(general).getByRole('link',{name:/General MBA admission notice/})).toHaveAttribute('href','https://acad.uohyd.ac.in/mba26.html');
        expect(section.querySelector('a[href^="/colleges/"]')).toBeNull();expect(section.querySelector('a[href^="/courses/"]')).toBeNull();expect(screen.getAllByText('Not verified in this source record')).toHaveLength(8);
        expect((await generateMetadata(props)).robots).toMatchObject({index:false,follow:true});
        cleanup();render(await SourceInstitutionPage({params:Promise.resolve({kind:'university',sourceId:'ugc-university-1'})}));
        expect(screen.queryByRole('heading',{name:'University of Hyderabad · 2026–27 programme references'})).toBeNull();
    });
    it('links the historical references only on the exact matching university source card',async()=>{
        render(await CataloguePage({searchParams:Promise.resolve({kind:'university',q:'University of Hyderabad'})}));
        expect(screen.getAllByRole('link',{name:'10 reviewed historical programme references'})).toHaveLength(1);
        expect(screen.getByRole('link',{name:'10 reviewed historical programme references'})).toHaveAttribute('href','/official-institution-catalogue/university/ugc-university-4#university-hyderabad-programme-references');
        cleanup();render(await CataloguePage({searchParams:Promise.resolve({kind:'college',q:'University of Hyderabad'})}));
        expect(screen.queryByRole('link',{name:'10 reviewed historical programme references'})).toBeNull();
    });
    it('uses one dynamic route, no static enumeration, and fails closed on invalid record',async()=>{
        expect(dynamic).toBe('force-dynamic');
        expect('generateStaticParams' in detailRoute).toBe(false);
        const props={params:Promise.resolve({kind:'unknown',sourceId:'ugc-university-1'})};
        await expect(SourceInstitutionPage(props)).rejects.toThrow();
        await expect(generateMetadata(props)).rejects.toThrow();
    });
    it('links exactly the bounded catalogue page, not all snapshot records',async()=>{
        const {container}=render(await CataloguePage({searchParams:Promise.resolve({kind:'university'})}));
        const links=screen.getAllByRole('link',{name:'View source record'});
        const result=ugcRegistryPage({kind:'university'});
        expect(links).toHaveLength(24);
        expect(links.map(link=>link.getAttribute('href'))).toEqual(result.rows.map(ugcRegistryDetailHref));
        expect(container.innerHTML.length).toBeLessThan(250000);
    });
});

describe('exact supplemental issuer evidence for UGC registry university candidates',()=>{
    it('renders only the selected institution scope on each of eight exact detail routes',async()=>{
        const expected=[['378',2],['387',1],['209',3],['854',2],['127',1],['549',2],['1041',3],['1319',4]] as const;
        for(const [id,count] of expected){
            const props={params:Promise.resolve({kind:'university',sourceId:'ugc-university-'+id})};
            const {container}=render(await SourceInstitutionPage(props));
            const section=container.querySelector('#reviewed-university-programme-references') as HTMLElement;
            expect(section).toBeInTheDocument();expect(section.querySelectorAll('details')).toHaveLength(count);
            expect(within(section).getByText(/not a complete course catalogue or a published Admissionsathi college profile/)).toBeInTheDocument();
            expect(within(section).getByText(/No live course links, admission guarantee/)).toBeInTheDocument();
            expect(section.querySelector('a[href^="/colleges/"],a[href^="/courses/"],a[href^="/exams/"]')).toBeNull();
            for(const link of section.querySelectorAll('a')){
                expect(link.href.startsWith('https://')).toBe(true);
                expect(link).toHaveAttribute('rel','noopener noreferrer');
                expect(link).toHaveAttribute('target','_blank');
            }
            expect((await generateMetadata(props)).robots).toMatchObject({index:false,follow:true});
            expect(container.innerHTML.length).toBeLessThan(45000);
            if(id==='209') expect(section.querySelector('a[href="https://oms.bdu.ac.in/admissions/program-info.php?prog_id=59"]')).toBeInTheDocument();
            if(id==='1319') expect(section.querySelector('a[href="https://www.asu.ac.in/index_news_details.php?p=0543"]')).toBeInTheDocument();
            cleanup();
        }
    });
    it('links exact bounded candidate card only, leaves UoH existing reference unchanged and no programme panel on unrelated rows',async()=>{
        render(await CataloguePage({searchParams:Promise.resolve({kind:'university',q:'Shivaji University'})}));
        expect(screen.getByRole('link',{name:'2 reviewed programme references'})).toHaveAttribute('href','/official-institution-catalogue/university/ugc-university-378#reviewed-university-programme-references');
        cleanup();
        render(await SourceInstitutionPage({params:Promise.resolve({kind:'university',sourceId:'ugc-university-4'})}));
        expect(screen.queryByRole('heading',{name:'Reviewed university programme references'})).toBeNull();
        expect(screen.getByRole('heading',{name:'University of Hyderabad · 2026–27 programme references'})).toBeInTheDocument();
        cleanup();
        render(await SourceInstitutionPage({params:Promise.resolve({kind:'university',sourceId:'ugc-university-1'})}));
        expect(screen.queryByRole('heading',{name:'Reviewed university programme references'})).toBeNull();
    });
});

describe('second independent registry source programme cohort',()=>{
    it('renders twenty additional references only in nine exact source detail routes; preserves noindex',async()=>{
        const expected=[['99',3],['101',1],['1426',2],['1025',2],['206',3],['676',3],['804',3],['799',2],['258',1]] as const;
        for(const [id,count] of expected){
            const props={params:Promise.resolve({kind:'university',sourceId:'ugc-university-'+id})};
            const {container}=render(await SourceInstitutionPage(props));
            const section=container.querySelector('#reviewed-university-programme-references') as HTMLElement;
            expect(section).toBeInTheDocument();expect(section.querySelectorAll('details')).toHaveLength(count);
            expect(within(section).getByText(/not a complete course catalogue or a published Admissionsathi college profile/)).toBeInTheDocument();
            expect(section.querySelector('a[href^="/colleges/"],a[href^="/courses/"],a[href^="/exams/"]')).toBeNull();
            for(const link of section.querySelectorAll('a')){
                expect(link.href.startsWith('https://')).toBe(true);
                expect(link).toHaveAttribute('rel','noopener noreferrer');
            }
            expect((await generateMetadata(props)).robots).toMatchObject({index:false,follow:true});
            expect(container.innerHTML.length).toBeLessThan(45000);
            if(id==='804')expect(within(section).getAllByText('2026–28')).toHaveLength(3);
            if(id==='1426')expect(within(section).getByText(/Science stream PG classes at Birjhora Mahavidyalaya/)).toBeInTheDocument();
            if(id==='799')expect(within(section).getByRole('link',{name:/Reviewed official university website/})).toHaveAttribute('href','https://www.gsfcuniversity.ac.in/');
            cleanup();
        }
    });
    it('links the exact candidate directory card and withholds the ambiguous Bengaluru row',async()=>{
        render(await CataloguePage({searchParams:Promise.resolve({kind:'university',q:'Bhattadev University'})}));
        expect(screen.getByRole('link',{name:'2 reviewed programme references'})).toHaveAttribute('href','/official-institution-catalogue/university/ugc-university-1025#reviewed-university-programme-references');
        cleanup();
        render(await SourceInstitutionPage({params:Promise.resolve({kind:'university',sourceId:'ugc-university-914'})}));
        expect(screen.queryByRole('heading',{name:'Reviewed university programme references'})).toBeNull();
    });
});

describe('third independent registry source programme cohort',()=>{
    it('renders 26 additional references only in eleven exact source detail routes; preserves noindex',async()=>{
        const expected=[['1172',2],['1347',3],['189',2],['765',3],['632',2],['131',3],['213',1],['369',3],['309',3],['901',1],['850',3]] as const;
        for(const [id,count] of expected){
            const props={params:Promise.resolve({kind:'university',sourceId:'ugc-university-'+id})};
            const {container}=render(await SourceInstitutionPage(props));
            const section=container.querySelector('#reviewed-university-programme-references') as HTMLElement;
            expect(section).toBeInTheDocument();expect(section.querySelectorAll('details')).toHaveLength(count);
            expect(within(section).getByText(/not a complete course catalogue or a published Admissionsathi college profile/)).toBeInTheDocument();
            expect(section.querySelector('a[href^="/colleges/"],a[href^="/courses/"],a[href^="/exams/"]')).toBeNull();
            for(const link of section.querySelectorAll('a')){
                expect(link.href.startsWith('https://')).toBe(true);
                expect(link).toHaveAttribute('rel','noopener noreferrer');
            }
            expect((await generateMetadata(props)).robots).toMatchObject({index:false,follow:true});
            expect(container.innerHTML.length).toBeLessThan(45000);
            if(id==='765')expect(within(section).getByText(/former Jamuguri, Rowriah address/)).toBeInTheDocument();
            if(id==='309')expect(within(section).getByText(/UGC snapshot spelling Kamraj/)).toBeInTheDocument();
            if(id==='901')expect(within(section).getByText('2026–28')).toBeInTheDocument();
            cleanup();
        }
    });
    it('links exact additional directory cards and withholds unclear MIT ADT/IGIDR source rows',async()=>{
        render(await CataloguePage({searchParams:Promise.resolve({kind:'university',q:'Adani University'})}));
        expect(screen.getByRole('link',{name:'2 reviewed programme references'})).toHaveAttribute('href','/official-institution-catalogue/university/ugc-university-1172#reviewed-university-programme-references');
        cleanup();
        for(const id of ['827','103']){
            render(await SourceInstitutionPage({params:Promise.resolve({kind:'university',sourceId:'ugc-university-'+id})}));
            expect(screen.queryByRole('heading',{name:'Reviewed university programme references'})).toBeNull();
            cleanup();
        }
    });
});

describe('fourth independent registry source programme cohort',()=>{
    it('renders 26 additional references only in twelve exact detail routes; preserves noindex',async()=>{
        const expected=[['767',2],['1076',1],['538',3],['922',2],['1034',2],['173',3],['855',3],['744',2],['1084',2],['630',2],['643',1],['461',3]] as const;
        for(const [id,count] of expected){
            const props={params:Promise.resolve({kind:'university',sourceId:'ugc-university-'+id})};
            const {container}=render(await SourceInstitutionPage(props));
            const section=container.querySelector('#reviewed-university-programme-references') as HTMLElement;
            expect(section).toBeInTheDocument();expect(section.querySelectorAll('details')).toHaveLength(count);
            expect(within(section).getByText(/not a complete course catalogue or a published Admissionsathi college profile/)).toBeInTheDocument();
            expect(within(section).getByText(/2027 intake references are issuer-announced/)).toBeInTheDocument();
            expect(section.querySelector('a[href^="/colleges/"],a[href^="/courses/"],a[href^="/exams/"]')).toBeNull();
            for(const link of section.querySelectorAll('a')){
                expect(link.href.startsWith('https://')).toBe(true);
                expect(link).toHaveAttribute('rel','noopener noreferrer');
            }
            expect((await generateMetadata(props)).robots).toMatchObject({index:false,follow:true});
            expect(container.innerHTML.length).toBeLessThan(45000);
            if(id==='744')expect(within(section).getByText('February 2027')).toBeInTheDocument();
            if(id==='1084')expect(within(section).getByText('2027–29')).toBeInTheDocument();
            cleanup();
        }
    });
    it('links exact Bennett source card and withholds unresolved BBMKU registry row',async()=>{
        render(await CataloguePage({searchParams:Promise.resolve({kind:'university',q:'Bennett University'})}));
        expect(screen.getByRole('link',{name:'3 reviewed programme references'})).toHaveAttribute('href','/official-institution-catalogue/university/ugc-university-855#reviewed-university-programme-references');
        cleanup();
        render(await SourceInstitutionPage({params:Promise.resolve({kind:'university',sourceId:'ugc-university-951'})}));
        expect(screen.queryByRole('heading',{name:'Reviewed university programme references'})).toBeNull();
    });
});

describe('fifth independent registry source programme cohort',()=>{
    it('renders 23 additional references only on eleven exact source detail routes, with noindex',async()=>{
        const expected=[['452',3],['1080',1],['1003',1],['887',3],['786',2],['1346',1],['246',2],['993',2],['1093',3],['262',3],['186',2]] as const;
        for(const [id,count] of expected){
            const props={params:Promise.resolve({kind:'university',sourceId:'ugc-university-'+id})};
            const {container}=render(await SourceInstitutionPage(props));
            const section=container.querySelector('#reviewed-university-programme-references') as HTMLElement;
            expect(section).toBeInTheDocument();expect(section.querySelectorAll('details')).toHaveLength(count);
            expect(within(section).getByText(/not a complete course catalogue or a published Admissionsathi college profile/)).toBeInTheDocument();
            expect(section.querySelector('a[href^="/colleges/"],a[href^="/courses/"],a[href^="/exams/"]')).toBeNull();
            for(const link of section.querySelectorAll('a')){
                expect(link.href.startsWith('https://')).toBe(true);
                expect(link).toHaveAttribute('rel','noopener noreferrer');
            }
            expect((await generateMetadata(props)).robots).toMatchObject({index:false,follow:true});
            expect(container.innerHTML.length).toBeLessThan(45000);
            if(id==='262')expect(within(section).getByText(/not Vadali or affiliated colleges/)).toBeInTheDocument();
            if(id==='1093')expect(within(section).getByText(/only SSPU programmes included/)).toBeInTheDocument();
            cleanup();
        }
    });
    it('links exact Jaipur National University card and withholds Atmiya source row without cycle evidence',async()=>{
        render(await CataloguePage({searchParams:Promise.resolve({kind:'university',q:'Jaipur National University'})}));
        expect(screen.getByRole('link',{name:'3 reviewed programme references'})).toHaveAttribute('href','/official-institution-catalogue/university/ugc-university-452#reviewed-university-programme-references');
        cleanup();
        render(await SourceInstitutionPage({params:Promise.resolve({kind:'university',sourceId:'ugc-university-958'})}));
        expect(screen.queryByRole('heading',{name:'Reviewed university programme references'})).toBeNull();
    });
});

describe('sixth independent registry source programme cohort',()=>{
    it('renders 16 further programme references on ten exact detail routes, with noindex',async()=>{
        const expected=[['1203',2],['1322',2],['1016',2],['1260',3],['1415',1],['1410',2],['440',1],['747',1],['1208',1],['53',1]] as const;
        for(const [id,count] of expected){
            const props={params:Promise.resolve({kind:'university',sourceId:'ugc-university-'+id})};
            const {container}=render(await SourceInstitutionPage(props));
            const section=container.querySelector('#reviewed-university-programme-references') as HTMLElement;
            expect(section).toBeInTheDocument();expect(section.querySelectorAll('details')).toHaveLength(count);
            expect(within(section).getByText(/not a complete course catalogue or a published Admissionsathi college profile/)).toBeInTheDocument();
            expect(section.querySelector('a[href^="/colleges/"],a[href^="/courses/"],a[href^="/exams/"]')).toBeNull();
            for(const link of section.querySelectorAll('a')){
                expect(link.href.startsWith('https://')).toBe(true);
                expect(link).toHaveAttribute('rel','noopener noreferrer');
            }
            expect((await generateMetadata(props)).robots).toMatchObject({index:false,follow:true});
            expect(container.innerHTML.length).toBeLessThan(45000);
            if(id==='1260')expect(within(section).getAllByText(/Meghalaya domicile: MEG UAT/)).toHaveLength(3);
            if(id==='1322')expect(within(section).getByText(/current temporary address/)).toBeInTheDocument();
            cleanup();
        }
    });
    it('links exact NLU Meghalaya source card and does not add unrelated affiliated rows',async()=>{
        render(await CataloguePage({searchParams:Promise.resolve({kind:'university',q:'National Law University of Meghalaya'})}));
        expect(screen.getByRole('link',{name:'3 reviewed programme references'})).toHaveAttribute('href','/official-institution-catalogue/university/ugc-university-1260#reviewed-university-programme-references');
        cleanup();
        render(await SourceInstitutionPage({params:Promise.resolve({kind:'university',sourceId:'ugc-university-1068'})}));
        expect(screen.queryByRole('heading',{name:'Reviewed university programme references'})).toBeNull();
    });
});

describe('seventh independent registry source programme cohort',()=>{
    it('renders 20 additional reviewed references on ten exact source detail routes, with noindex',async()=>{
        const expected=[['139',3],['137',2],['560',3],['260',2],['973',1],['824',2],['719',2],['166',1],['43',2],['421',2]] as const;
        for(const [id,count] of expected){
            const props={params:Promise.resolve({kind:'university',sourceId:'ugc-university-'+id})};
            const {container}=render(await SourceInstitutionPage(props));
            const section=container.querySelector('#reviewed-university-programme-references') as HTMLElement;
            expect(section).toBeInTheDocument();expect(section.querySelectorAll('details')).toHaveLength(count);
            expect(within(section).getByText(/not a complete course catalogue or a published Admissionsathi college profile/)).toBeInTheDocument();
            expect(section.querySelector('a[href^="/colleges/"],a[href^="/courses/"],a[href^="/exams/"]')).toBeNull();
            for(const link of section.querySelectorAll('a')){
                expect(link.href.startsWith('https://')).toBe(true);
                expect(link).toHaveAttribute('rel','noopener noreferrer');
            }
            expect((await generateMetadata(props)).robots).toMatchObject({index:false,follow:true});
            expect(container.innerHTML.length).toBeLessThan(45000);
            if(id==='973')expect(within(section).getByText(/exact year-specific route withheld/)).toBeInTheDocument();
            if(id==='824')expect(within(section).getByText(/admissions closed September 30, 2026/)).toBeInTheDocument();
            cleanup();
        }
    });
    it('links exact Karunya card and withholds inaccessible MNLU Aurangabad direct evidence',async()=>{
        render(await CataloguePage({searchParams:Promise.resolve({kind:'university',q:'Karunya Institute of Technology and Sciences'})}));
        expect(screen.getByRole('link',{name:'3 reviewed programme references'})).toHaveAttribute('href','/official-institution-catalogue/university/ugc-university-139#reviewed-university-programme-references');
        cleanup();
        render(await SourceInstitutionPage({params:Promise.resolve({kind:'university',sourceId:'ugc-university-1193'})}));
        expect(screen.queryByRole('heading',{name:'Reviewed university programme references'})).toBeNull();
    });
});

describe('eighth independent registry source programme cohort',()=>{
    it('renders 14 further references on ten exact detail routes, preserving noindex and issuer claims',async()=>{
        const expected=[['488',2],['772',1],['583',2],['1148',2],['176',1],['178',2],['941',1],['474',1],['432',1],['788',1]] as const;
        for(const [id,count] of expected){
            const props={params:Promise.resolve({kind:'university',sourceId:'ugc-university-'+id})};
            const {container}=render(await SourceInstitutionPage(props));
            const section=container.querySelector('#reviewed-university-programme-references') as HTMLElement;
            expect(section).toBeInTheDocument();expect(section.querySelectorAll('details')).toHaveLength(count);
            expect(within(section).getByText(/not a complete course catalogue or a published Admissionsathi college profile/)).toBeInTheDocument();
            expect(section.querySelector('a[href^="/colleges/"],a[href^="/courses/"],a[href^="/exams/"]')).toBeNull();
            for(const link of section.querySelectorAll('a')){
                expect(link.href.startsWith('https://')).toBe(true);
                expect(link).toHaveAttribute('rel','noopener noreferrer');
            }
            expect((await generateMetadata(props)).robots).toMatchObject({index:false,follow:true});
            expect(container.innerHTML.length).toBeLessThan(45000);
            if(id==='488')expect(within(section).getByText(/not affiliated institutes/)).toBeInTheDocument();
            if(id==='1148')expect(within(section).getByRole('link',{name:/Reviewed official university website/})).toHaveAttribute('href','https://www.outr.ac.in/');
            cleanup();
        }
    });
    it('links the exact MAKAUT source row and abstains on distinct UEM Jaipur',async()=>{
        render(await CataloguePage({searchParams:Promise.resolve({kind:'university',q:'Maulana Abul Kalam Azad University of Technology'})}));
        expect(screen.getByRole('link',{name:'2 reviewed programme references'})).toHaveAttribute('href','/official-institution-catalogue/university/ugc-university-488#reviewed-university-programme-references');
        cleanup();
        render(await SourceInstitutionPage({params:Promise.resolve({kind:'university',sourceId:'ugc-university-645'})}));
        expect(screen.queryByRole('heading',{name:'Reviewed university programme references'})).toBeNull();
    });
});

describe('ninth independent registry source programme cohort',()=>{
    it('renders twenty further references only on eleven exact detail routes, retaining noindex',async()=>{
        const expected=[['930',2],['542',2],['620',2],['703',1],['815',2],['647',2],['623',2],['1266',2],['942',2],['1315',1],['1066',2]] as const;
        for(const [id,count] of expected){
            const props={params:Promise.resolve({kind:'university',sourceId:'ugc-university-'+id})};
            const {container}=render(await SourceInstitutionPage(props));
            const section=container.querySelector('#reviewed-university-programme-references') as HTMLElement;
            expect(section).toBeInTheDocument();expect(section.querySelectorAll('details')).toHaveLength(count);
            expect(within(section).getByText(/not a complete course catalogue or a published Admissionsathi college profile/)).toBeInTheDocument();
            expect(section.querySelector('a[href^="/colleges/"],a[href^="/courses/"],a[href^="/exams/"]')).toBeNull();
            for(const link of section.querySelectorAll('a')){
                expect(link.href.startsWith('https://')).toBe(true);
                expect(link).toHaveAttribute('rel','noopener noreferrer');
            }
            expect((await generateMetadata(props)).robots).toMatchObject({index:false,follow:true});
            expect(container.innerHTML.length).toBeLessThan(45000);
            if(id==='1315')expect(within(section).getByText(/separate university from Sharda Greater Noida/)).toBeInTheDocument();
            if(id==='703')expect(within(section).getByText('2026–27')).toBeInTheDocument();
            cleanup();
        }
    });
    it('links exact Quantum source card and does not map Chitkara Himachal Pradesh by shared name',async()=>{
        render(await CataloguePage({searchParams:Promise.resolve({kind:'university',q:'Quantum University'})}));
        expect(screen.getByRole('link',{name:'2 reviewed programme references'})).toHaveAttribute('href','/official-institution-catalogue/university/ugc-university-930#reviewed-university-programme-references');
        cleanup();
        render(await SourceInstitutionPage({params:Promise.resolve({kind:'university',sourceId:'ugc-university-431'})}));
        expect(screen.queryByRole('heading',{name:'Reviewed university programme references'})).toBeNull();
    });
});

describe('tenth independent registry source programme cohort',()=>{
    it('renders thirteen further references only on eight exact detail routes, retaining noindex',async()=>{
        const expected=[['619',2],['621',2],['478',2],['467',1],['464',1],['627',1],['762',2],['541',2]] as const;
        for(const [id,count] of expected){
            const props={params:Promise.resolve({kind:'university',sourceId:'ugc-university-'+id})};
            const {container}=render(await SourceInstitutionPage(props));
            const section=container.querySelector('#reviewed-university-programme-references') as HTMLElement;
            expect(section).toBeInTheDocument();expect(section.querySelectorAll('details')).toHaveLength(count);
            expect(within(section).getByText(/not a complete course catalogue or a published Admissionsathi college profile/)).toBeInTheDocument();
            expect(section.querySelector('a[href^="/colleges/"],a[href^="/courses/"],a[href^="/exams/"]')).toBeNull();
            for(const link of section.querySelectorAll('a')){
                expect(link.href.startsWith('https://')).toBe(true);
                expect(link).toHaveAttribute('rel','noopener noreferrer');
            }
            expect((await generateMetadata(props)).robots).toMatchObject({index:false,follow:true});
            expect(container.innerHTML.length).toBeLessThan(45000);
            if(id==='762')expect(within(section).getByText(/not Noida satellite campus/)).toBeInTheDocument();
            if(id==='541')expect(within(section).getAllByText('2025–26')).toHaveLength(2);
            cleanup();
        }
    });
    it('links exact Maharishi source card and does not map distinct unsupported identity',async()=>{
        render(await CataloguePage({searchParams:Promise.resolve({kind:'university',q:'Maharishi University of Information Technology'})}));
        expect(screen.getByRole('link',{name:'2 reviewed programme references'})).toHaveAttribute('href','/official-institution-catalogue/university/ugc-university-762#reviewed-university-programme-references');
        cleanup();
        render(await SourceInstitutionPage({params:Promise.resolve({kind:'university',sourceId:'ugc-university-431'})}));
        expect(screen.queryByRole('heading',{name:'Reviewed university programme references'})).toBeNull();
    });
});
