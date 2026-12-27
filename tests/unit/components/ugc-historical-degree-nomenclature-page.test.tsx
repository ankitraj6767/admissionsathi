/** @vitest-environment jsdom */
import { render,screen,within,fireEvent } from '@testing-library/react';
import { describe,it,expect,vi } from 'vitest';
import UgcHistoricalDegreeNomenclaturePage from '@/app/(public)/official-historical-degree-nomenclature/page';
import NcahpPage from '@/app/(public)/official-allied-health-degree-nomenclature/page';
import { UGC_HISTORY_ROUTE } from '@/lib/official-ugc-historical-degree-nomenclature';
vi.mock('next/navigation',()=>({usePathname:()=>UGC_HISTORY_ROUTE,useRouter:()=>({push:vi.fn(),prefetch:vi.fn()})}));
vi.mock('next/form',()=>({default:({prefetch,...props}:React.ComponentProps<'form'>&{prefetch?:boolean|null})=><form {...props} data-next-prefetch={String(prefetch)}/>}));
describe('historical UGC source archive actual route',()=>{
    it('shows 12 serials per page, exact historical context and no availability claim',async()=>{
        render(await UgcHistoricalDegreeNomenclaturePage({searchParams:Promise.resolve({})}));
        expect(screen.getByRole('heading',{name:'UGC degree nomenclature archive'})).toBeInTheDocument();expect(screen.getAllByRole('article')).toHaveLength(12);expect(screen.getByText('1–12 of 40 Gazette serials')).toBeInTheDocument();expect(screen.getByText(/Historical minimum is not the current programme length/)).toBeInTheDocument();expect(screen.getByRole('link',{name:/2025 UG\/PG regulations/})).toHaveAttribute('href','https://www.ugc.gov.in/pdfnews/5576784_UG-and-PG-Regulations-2025.pdf#page=12');expect(screen.getByRole('link',{name:'Next'})).toHaveAttribute('href',UGC_HISTORY_ROUTE+'?page=2');expect(screen.queryByRole('link',{name:/Apply now/i})).toBeNull();
    });
    it('shows original and amended durations as dated rows, resets stale form and keeps post PhD level intact',async()=>{
        const {rerender}=render(await UgcHistoricalDegreeNomenclaturePage({searchParams:Promise.resolve({discipline:'Education/ Teachers Training'})}));expect(screen.getAllByRole('article')).toHaveLength(5);
        const bed=screen.getByRole('heading',{name:'Bachelor of Education'}).closest('article')!;expect(within(bed).getByText('1 year')).toBeInTheDocument();expect(within(bed).getByText('2 years')).toBeInTheDocument();expect(within(bed).getByText(/superseded by shown amendment/)).toBeInTheDocument();expect(within(bed).getByRole('link',{name:/Gazette p. 2988/})).toHaveAttribute('href','https://www.ugc.gov.in/pdfnews/1061840_specification-of-degrees-july-2014.pdf#page=12');expect(within(bed).getByRole('link',{name:/^Gazette p\. 2 · PDF p\. 2/})).toHaveAttribute('href','https://www.ugc.gov.in/pdfnews/1289236_First-Amendment.pdf#page=2');
        const form=screen.getByRole('search');expect(form).toHaveAttribute('data-next-prefetch','false');expect(form.querySelector('[name=page]')).toBeNull();fireEvent.change(screen.getByLabelText('Search degree title or abbreviation'),{target:{value:'unsaved'}});
        rerender(await UgcHistoricalDegreeNomenclaturePage({searchParams:Promise.resolve({level:'postPhd'})}));expect(screen.getByRole('search')).not.toBe(form);expect(screen.getByLabelText('Search degree title or abbreviation')).toHaveValue('');expect(screen.getAllByRole('article')).toHaveLength(1);expect(screen.getByRole('heading',{name:'Doctor of Law'})).toBeInTheDocument();
        rerender(await UgcHistoricalDegreeNomenclaturePage({searchParams:Promise.resolve({level:['master','bachelor']})}));expect(screen.queryByRole('article')).toBeNull();expect(screen.getByRole('alert')).toHaveTextContent('Invalid or repeated filter');
    });
    it('links back from separate 2026 allied healthcare taxonomy without merging source counts',async()=>{render(await NcahpPage({searchParams:Promise.resolve({})}));expect(screen.getByRole('link',{name:'Historical UGC degree nomenclature'})).toHaveAttribute('href',UGC_HISTORY_ROUTE);expect(screen.getByText('1–12 of 54 degree-title rows')).toBeInTheDocument();});
});
