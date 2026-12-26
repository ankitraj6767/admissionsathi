// @vitest-environment jsdom
import { render,screen } from '@testing-library/react';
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
