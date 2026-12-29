// @vitest-environment jsdom
import {cleanup,render,screen,within} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import Page from '@/app/(public)/predictors/(index)/page';
import {VERIFIED_PREDICTOR_SLUGS,getVerifiedPredictorEntrypoint} from '@/lib/verified-predictor-entrypoints';
import {HISTORICAL_RANK_GUIDES} from '@/config/historical-rank-guides';
const {list}=vi.hoisted(()=>({list:vi.fn()}));
vi.mock('@/services/predictor.service',()=>({getPredictorList:list}));
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children,...props}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href} {...props}>{children}</a>}));
vi.mock('@/components/shared/page-header',()=>({PageHeader:({title}:{title:string})=><h1>{title}</h1>}));
vi.mock('@/components/shared/content-blocks',()=>({SectionCard:({title,children}:{title:string;children:React.ReactNode})=><section><h2>{title}</h2>{children}</section>,CtaBanner:()=>null}));
vi.mock('@/components/ui/primitives',()=>({EmptyState:({title}:{title:string})=><p>{title}</p>,IconTile:()=>null}));
vi.mock('@/lib/seo/json-ld',()=>({JsonLd:()=>null,buildBreadcrumbJsonLd:()=>({}),buildItemListJsonLd:()=>({})}));
afterEach(()=>{cleanup();list.mockReset();});
describe('independent official predictor guide discovery',()=>{
    it('shows exact source guide cards even when no CMS predictor records exist',async()=>{
        list.mockResolvedValue([]);
        const {container}=render(await Page());
        expect(screen.getByRole('heading',{name:`${VERIFIED_PREDICTOR_SLUGS.length} official evidence guides`})).toBeInTheDocument();
        for(const slug of VERIFIED_PREDICTOR_SLUGS)expect(container.querySelectorAll('a[href="/predictors/'+slug+'"]')).toHaveLength(1);
        expect(screen.getByRole('link',{name:/JEE Advanced admission evidence/})).toHaveAttribute('href','/predictors/jee-advanced-college-predictor');
        expect(screen.getByText('No other published catalogue tools listed')).toBeInTheDocument();
        expect(screen.getByRole('heading',{name:'Rank & college predictors'})).toBeInTheDocument();
        expect(screen.getByRole('heading',{name:'Explore rank evidence'})).toBeInTheDocument();
        expect(screen.getByRole('heading',{name:'Compare college cutoffs'})).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/JEE Advanced Historical CRL planning range/})).toHaveAttribute('href','/rank-evidence');
        expect(screen.getByRole('link',{name:/NEET UG NTA historical aggregate score/})).toHaveAttribute('href','/neet-ug-score-evidence');
        expect(screen.getByRole('link',{name:/Find cutoff guides by exam or state/})).toHaveAttribute('href','/historical-admission-ranks');
        expect(screen.getByText(`${HISTORICAL_RANK_GUIDES.length} historical source guides`)).toBeInTheDocument();
        expect(screen.getByRole('link',{name:'Official authorities'})).toHaveAttribute('href','/counselling-authorities');
        const tasks=screen.getByRole('region',{name:'What would you like to do?'});
        const marks=within(tasks).getByRole('heading',{name:'Explore rank evidence'}).closest('article')!;
        const cutoffs=within(tasks).getByRole('heading',{name:'Compare college cutoffs'}).closest('article')!;
        const policy=within(tasks).getByRole('heading',{name:'Check admission policy'}).closest('article')!;
        expect(within(marks).getByRole('link',{name:/JEE Advanced category rank evidence.*CRL-PwD historical brackets only/})).toHaveAttribute('href','/jee-advanced-category-rank-evidence');
        expect(within(marks).getByRole('link',{name:/NEET UG.*not a fitted rank model/})).toHaveAttribute('href','/neet-ug-score-evidence');
        expect(marks).toHaveTextContent('No current-rank conversion is implied');
        expect(within(cutoffs).getByRole('link',{name:/JoSAA historical interval audit.*2026 holdout, misses and abstentions/})).toHaveAttribute('href','/josaa-final-stage-backtest');
        expect(cutoffs).toHaveTextContent('not a future cutoff forecast, admission probability or offer');
        expect(within(policy).getByRole('link',{name:/IIM minimum CAT criteria.*overall and sectional policy thresholds/})).toHaveAttribute('href','/cat-minimum-percentile-criteria');
        expect(within(policy).getByRole('link',{name:/IIM Guwahati profile score.*MBA 2027–29.*Stage 2 educational calculation, CAT 2026/})).toHaveAttribute('href','/iim-guwahati-profile-score');
        expect(policy).toHaveTextContent('does not determine an interview call, selection or admission chance');
        expect(within(tasks).getByRole('link',{name:'Official exam catalogue'})).toHaveAttribute('href','/official-exam-catalogue');
        expect(tasks).toHaveTextContent('Exam catalogue coverage does not imply a predictor is available.');
        const taskUrls=[...tasks.querySelectorAll('a')].map(link=>link.getAttribute('href'));
        expect(new Set(taskUrls).size).toBe(taskUrls.length);
        expect(taskUrls).toHaveLength(10);
        for(const link of tasks.querySelectorAll('a'))expect(link).toHaveClass('min-h-11');
        expect(list).toHaveBeenCalledTimes(1);
    });
    it('places the exact source-native cards first, distinguishes source metrics, and preserves full caveats',async()=>{
        list.mockResolvedValue([]);
        render(await Page());
        const evidence=screen.getByRole('region',{name:`${VERIFIED_PREDICTOR_SLUGS.length} official evidence guides`});
        const tasks=screen.getByRole('region',{name:'What would you like to do?'});
        expect(evidence.compareDocumentPosition(tasks)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(within(evidence).getByRole('link',{name:'Choose by marks, rank or percentile'})).toHaveAttribute('href','#predictor-start');
        expect(within(tasks).getByRole('heading',{name:'What would you like to do?'})).toHaveAttribute('tabindex','-1');
        expect(within(tasks).getByRole('heading',{name:'What would you like to do?'})).toHaveClass('scroll-mt-3','max-[380px]:scroll-mt-7');
        for(const slug of VERIFIED_PREDICTOR_SLUGS){
            const entry=getVerifiedPredictorEntrypoint(slug)!;
            const link=within(evidence).getByRole('link',{name:new RegExp(entry.exam+' admission evidence')});
            expect(link).toHaveAttribute('href','/predictors/'+slug);
            expect(link).toHaveClass('min-h-11','min-w-0');
            expect(link).toHaveAccessibleName(entry.exam+' admission evidence');
            expect(link).toHaveAttribute('aria-describedby',slug+'-metric '+slug+'-source '+slug+'-scope');
            expect(within(link).getByText(entry.scope)).toBeInTheDocument();
            expect(within(link).getByText(entry.source)).toBeInTheDocument();
            expect(link.querySelector('[class*="line-clamp"],[class*="truncate"],[class*="sr-only"]')).toBeNull();
        }
        expect(within(evidence).getByText('DU minimum scores')).toBeInTheDocument();
        expect(within(evidence).getByText('Minimum percentile policy')).toBeInTheDocument();
        expect(within(evidence).getByText('Opening & closing ranks')).toBeInTheDocument();
        expect(evidence).toHaveTextContent('None is a prediction of admission probability.');
    });
    it('offers three exact result-type shortcuts with focusable distinct targets before the exam cards',async()=>{
        list.mockResolvedValue([]);
        const {container}=render(await Page());
        const shortcuts=screen.getByRole('navigation',{name:'Choose guidance by your result'});
        const targets=[
            [/I have marks.*Rank evidence/,'#predictor-marks','Explore rank evidence'],
            [/I have a rank or score.*College cutoffs/,'#predictor-cutoffs','Compare college cutoffs'],
            [/I have CAT percentiles.*Admission policy/,'#predictor-cat','Check admission policy'],
        ] as const;
        expect(within(shortcuts).getAllByRole('link')).toHaveLength(3);
        for(const [name,href,target] of targets){
            const link=within(shortcuts).getByRole('link',{name});
            expect(link).toHaveAttribute('href',href);
            expect(link).toHaveClass('min-h-11','min-w-0');
            const heading=screen.getByRole('heading',{name:target});
            expect(heading.id).toBe(href.substring(1));
            expect(heading).toHaveAttribute('tabindex','-1');
            expect(heading).toHaveClass('scroll-mt-3','max-[380px]:scroll-mt-7');
            expect(container.querySelectorAll(href)).toHaveLength(1);
        }
        const firstExam=screen.getByRole('link',{name:'JEE Main admission evidence'});
        expect(shortcuts.compareDocumentPosition(firstExam)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(list).toHaveBeenCalledTimes(1);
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
