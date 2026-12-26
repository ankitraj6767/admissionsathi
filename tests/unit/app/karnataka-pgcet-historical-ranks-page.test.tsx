// @vitest-environment jsdom
import {cleanup,render,screen,fireEvent} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import Page,{generateMetadata} from '@/app/(public)/karnataka-pgcet-historical-ranks/page';
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href}>{children}</a>}));
vi.mock('@/components/shared/page-header',()=>({PageHeader:({title}:{title:string})=><h1>{title}</h1>}));
afterEach(cleanup);
describe('KEA PGCET historical rank route',()=>{
    it('renders only first 36 source rows, no personal comparison before exact category selection',async()=>{
        const props={searchParams:Promise.resolve({})};
        const {container}=render(await Page(props));
        expect(screen.getByRole('heading',{name:'Karnataka PGCET MBA / MCA rank cutoffs'})).toBeInTheDocument();
        expect(screen.getByRole('heading',{name:'1–36 of 315 printed programme rows'})).toBeInTheDocument();
        expect(container.querySelectorAll('li h3')).toHaveLength(36);
        expect(screen.queryByLabelText(/rank \(optional\)/)).not.toBeInTheDocument();
        expect(screen.getByText('5,758')).toBeInTheDocument();
        expect(screen.getByRole('link',{name:'Next'})).toHaveAttribute('href','/karnataka-pgcet-historical-ranks?page=2');
        expect((await generateMetadata(props)).robots).toMatchObject({index:true});
    },15000);
    it('exact final MCA rank comparator, local only, and selected document link',async()=>{
        const props={searchParams:Promise.resolve({round:'final',programme:'mca',q:'C401',category:'GM'})};
        render(await Page(props));
        expect(screen.getByRole('heading',{name:'1–1 of 1 printed programme rows'})).toBeInTheDocument();
        expect(screen.getByText('15,527')).toBeInTheDocument();
        const rank=screen.getByLabelText('2025 PGCET MCA rank (optional)');
        fireEvent.change(rank,{target:{value:'15527'}});
        expect(screen.getByText(/At or ahead of this historical recorded cutoff/)).toBeInTheDocument();
        fireEvent.change(rank,{target:{value:'15528'}});
        expect(screen.getByText(/Behind this historical recorded cutoff/)).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/Verify PDF page 1/})).toHaveAttribute('href','https://cetonline.karnataka.gov.in/keawebentry456/pgcet2025/PGCET_2025_FIN_R_C.pdf#page=1');
        expect(screen.getByRole('link',{name:/Verify PDF page 1/})).toHaveAttribute('rel','noopener noreferrer');
        expect(window.location.search).not.toContain('15528');
        const m=await generateMetadata(props);expect(m.robots).toMatchObject({index:false,follow:true});
    });
    it('preserves duplicate B360 programme labels separately and disables comparison; final Kalyana dashes not zero',async()=>{
        render(await Page({searchParams:Promise.resolve({q:'B360',category:'GM'})}));
        expect(screen.getByRole('heading',{name:'1–2 of 2 printed programme rows'})).toBeInTheDocument();
        expect(screen.getAllByText(/Source row retained separately/)).toHaveLength(2);
        fireEvent.change(screen.getByLabelText('2025 PGCET MBA rank (optional)'),{target:{value:'1000'}});
        expect(screen.queryByText(/At or ahead of this historical recorded cutoff/)).not.toBeInTheDocument();
        cleanup();
        render(await Page({searchParams:Promise.resolve({round:'final',seat:'h',category:'GMH',q:'B018',missing:'1'})}));
        expect(screen.getByText(/issuer PDF prints no numerical cutoffs/)).toBeInTheDocument();
        expect(screen.getByText('Not reported (--)')).toBeInTheDocument();
        expect(screen.getByRole('heading',{name:'1–1 of 1 printed programme rows'})).toBeInTheDocument();
    });
});
