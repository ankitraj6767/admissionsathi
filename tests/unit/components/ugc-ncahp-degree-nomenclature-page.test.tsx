/** @vitest-environment jsdom */
import { describe,it,expect,vi } from 'vitest';
import { fireEvent,render,screen,within } from '@testing-library/react';
import TechnicalPage from '@/app/(public)/official-technical-course-nomenclature/page';
import UgcNcahpNomenclaturePage from '@/app/(public)/official-allied-health-degree-nomenclature/page';
import { UGC_NCAHP_SOURCE,UGC_NCAHP_ROUTE } from '@/lib/official-ugc-ncahp-degree-nomenclature';
vi.mock('next/navigation',()=>({usePathname:()=>UGC_NCAHP_ROUTE,useRouter:()=>({push:vi.fn(),prefetch:vi.fn()})}));
vi.mock('next/form',()=>({default:({prefetch,...props}:React.ComponentProps<'form'>&{prefetch?:boolean|null})=><form {...props} data-next-prefetch={String(prefetch)}/>}));
describe('official allied healthcare taxonomy actual route',()=>{
    it('renders only the bounded page with exact source locators, scope restrictions and source-only counts',async()=>{
        render(await UgcNcahpNomenclaturePage({searchParams:Promise.resolve({})}));
        expect(screen.getByRole('heading',{name:'Allied and healthcare degree names'})).toBeInTheDocument();expect(screen.getAllByRole('article')).toHaveLength(12);
        expect(screen.getByText('1–12 of 54 degree-title rows')).toBeInTheDocument();expect(screen.getByText(/not a list of institutions offering programmes/)).toBeInTheDocument();
        expect(screen.getByText(/Earlier admissions may receive degrees under the earlier notification/)).toBeInTheDocument();expect(screen.getByRole('link',{name:/UGC covering circular/})).toHaveAttribute('href',UGC_NCAHP_SOURCE+'#page=1');
        const optom=screen.getByRole('heading',{name:'Bachelor of Optometry'}).closest('article')!;expect(within(optom).getByText('5 years')).toBeInTheDocument();expect(within(optom).getByRole('link',{name:/Gazette p. 6/})).toHaveAttribute('href',UGC_NCAHP_SOURCE+'#page=8');
        expect(screen.getByRole('link',{name:'Next'})).toHaveAttribute('href',UGC_NCAHP_ROUTE+'?page=2');
        expect(screen.queryByRole('link',{name:/Apply now/i})).toBeNull();
    });
    it('renders exact filters with full source labels, no generic specialty alias, and malformed query fails closed',async()=>{
        const {rerender}=render(await UgcNcahpNomenclaturePage({searchParams:Promise.resolve({q:'MPT',level:'master',section:'specified'})}));
        expect(screen.getAllByRole('article')).toHaveLength(8);expect(screen.queryByRole('heading',{name:'Master of Physiotherapy'})).toBeNull();
        expect(screen.getByRole('heading',{name:'Master of Physiotherapy in Sports sciences'})).toBeInTheDocument();
        expect(screen.getByLabelText('Published level')).toHaveValue('master');expect(screen.getByLabelText('Gazette table section')).toHaveValue('specified');
        const form=screen.getByRole('search') as HTMLFormElement; expect(form).toHaveAttribute('data-next-prefetch','false'); expect(form).toHaveAttribute('action',UGC_NCAHP_ROUTE); expect(form.querySelector('[name=page]')).toBeNull();
        fireEvent.change(screen.getByLabelText('Search degree title or abbreviation'),{target:{value:'unsaved'}});
        rerender(await UgcNcahpNomenclaturePage({searchParams:Promise.resolve({q:'respiratory',level:'bachelor',section:'new'})}));
        expect(screen.getByRole('search')).not.toBe(form);expect(screen.getByLabelText('Search degree title or abbreviation')).toHaveValue('respiratory');
        expect(screen.getAllByRole('article')).toHaveLength(1);
        rerender(await UgcNcahpNomenclaturePage({searchParams:Promise.resolve({level:['bachelor','master']})}));expect(screen.queryByRole('article')).toBeNull();expect(screen.getByRole('alert')).toHaveTextContent('Invalid or repeated filter');
    });
    it('discoverable from the existing separate AICTE source page without merging taxonomies',async()=>{
        render(await TechnicalPage({searchParams:Promise.resolve({})}));
        expect(screen.getByRole('link',{name:'UGC allied and healthcare degree names'})).toHaveAttribute('href',UGC_NCAHP_ROUTE);
    });
});
