// @vitest-environment jsdom
import {cleanup,render,screen} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import Page from '@/app/(public)/predictors/(index)/page';
import {VERIFIED_PREDICTOR_SLUGS} from '@/lib/verified-predictor-entrypoints';
import {HISTORICAL_RANK_GUIDES} from '@/config/historical-rank-guides';
const {list}=vi.hoisted(()=>({list:vi.fn()}));
vi.mock('@/services/predictor.service',()=>({getPredictorList:list}));
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children,...props}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href} {...props}>{children}</a>}));
vi.mock('@/components/shared/page-header',()=>({PageHeader:({title}:{title:string})=><h1>{title}</h1>}));
vi.mock('@/components/shared/content-blocks',()=>({SectionCard:({title,children}:{title:string;children:React.ReactNode})=><section><h2>{title}</h2>{children}</section>,CtaBanner:()=>null}));
vi.mock('@/components/ui/primitives',()=>({EmptyState:({title}:{title:string})=><p>{title}</p>,IconTile:()=>null}));
vi.mock('@/lib/seo/json-ld',()=>({JsonLd:()=>null,buildBreadcrumbJsonLd:()=>({}),buildItemListJsonLd:()=>({})}));
afterEach(cleanup);
describe('independent official predictor guide discovery',()=>{
    it('shows exact source guide cards even when no CMS predictor records exist',async()=>{
        list.mockResolvedValue([]);
        const {container}=render(await Page());
        expect(screen.getByRole('heading',{name:'7 official evidence guides'})).toBeInTheDocument();
        for(const slug of VERIFIED_PREDICTOR_SLUGS)expect(container.querySelectorAll('a[href="/predictors/'+slug+'"]')).toHaveLength(1);
        expect(screen.getByRole('link',{name:/JEE Advanced admission evidence/})).toHaveAttribute('href','/predictors/jee-advanced-college-predictor');
        expect(screen.getByText('No other published catalogue tools listed')).toBeInTheDocument();
        expect(screen.getByRole('heading',{name:'Rank & college predictors'})).toBeInTheDocument();
        expect(screen.getByRole('heading',{name:'Explore rank evidence'})).toBeInTheDocument();
        expect(screen.getByRole('heading',{name:'Compare college cutoffs'})).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/JEE Advanced Historical CRL planning range/})).toHaveAttribute('href','/rank-evidence');
        expect(screen.getByRole('link',{name:/NEET UG NTA historical score/})).toHaveAttribute('href','/neet-ug-score-evidence');
        expect(screen.getByRole('link',{name:/Find cutoff guides by exam or state/})).toHaveAttribute('href','/historical-admission-ranks');
        expect(screen.getByText(`${HISTORICAL_RANK_GUIDES.length} historical source guides`)).toBeInTheDocument();
        expect(screen.getByRole('link',{name:'Official authorities'})).toHaveAttribute('href','/counselling-authorities');
    });
    it('deduplicates matching CMS slugs while preserving unrelated published tool copy and link',async()=>{
        list.mockResolvedValue([{_id:'one',slug:'jee-advanced-college-predictor',name:'Legacy title',description:'Legacy promise'},
            {_id:'two',slug:'other-published',name:'Other published tool',description:'Recorded historical thresholds'}]);
        const {container}=render(await Page());
        expect(container.querySelectorAll('a[href="/predictors/jee-advanced-college-predictor"]')).toHaveLength(1);
        expect(screen.queryByText('Legacy title')).not.toBeInTheDocument();
        expect(screen.getByRole('link',{name:/Other published tool/})).toHaveAttribute('href','/predictors/other-published');
    });
});
