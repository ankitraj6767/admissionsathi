import { ArrowRight, CircleAlert, GitCompare, SearchX } from 'lucide-react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { SearchComparisonCandidate, SearchComparisonProvider, SearchComparisonSummary } from '@/components/search/search-comparison-tray';
import { IconTile } from '@/components/ui/primitives';
import { publicSearchTopic } from '@/lib/search-privacy';
import type { SearchEntityType } from '@/config/constants';
import type { SearchHit, SearchResponse } from '@/services/search.service';
import {
    comparisonResultHref, comparisonResultSlug, SEARCH_SCOPES, scopedSearchExamples, searchDirectoryHref,
    searchResultFields, searchResultsHref, searchScopeInfo, visibleSearchGroups,
} from '@/lib/search-results-presentation';

const TOOLS = {
    match: { label: 'Find your college match', href: '/college-match', detail: 'Shortlist institutions using your preferences.', icon: 'Compass' },
    compare: { label: 'Compare colleges', href: '/compare-colleges', detail: 'Review recorded information side by side.', icon: 'GitCompare' },
    planner: { label: 'Admission planner', href: '/admission-planner', detail: 'Organise application steps and your dates.', icon: 'CalendarCheck' },
    calendar: { label: 'Admission calendar', href: '/admission-calendar', detail: 'Check source-linked exam and admission dates.', icon: 'CalendarDays' },
    career: { label: 'Career explorer', href: '/career-explorer', detail: 'Explore study and career pathways.', icon: 'Compass' },
    grants: { label: 'Scholarship finder', href: '/scholarship-finder', detail: 'Review eligibility and evidence-linked funding.', icon: 'Award' },
    costs: { label: 'Education cost planner', href: '/education-cost-planner', detail: 'Manually compare total study costs and confirmed funds in your browser.', icon: 'Calculator' },
    loans: { label: 'Loan calculator', href: '/education-loans/calculator', detail: 'Estimate repayment for your budget.', icon: 'Calculator' },
    predictors: { label: 'Admission predictors', href: '/predictors', detail: 'Explore estimates and their limitations.', icon: 'Target' },
} as const;
type Tool = keyof typeof TOOLS;
function toolKeys(scope?: SearchEntityType, term = ''): Tool[] {
    const exact = term.trim().toLowerCase().replace(/\s+/g, ' ');
    // A static student tool, not a catalogue query result or official issuer.
    // This presentation-only match does not change search telemetry.
    if (!scope && ['education cost planner', 'college cost planner', 'education budget', 'college budget', 'total education cost'].includes(exact)) return ['costs', 'loans', 'grants', 'planner'];
    if (scope === 'college' || scope === 'city' || scope === 'state') return ['match', 'compare', 'planner'];
    if (scope === 'course') return ['career', 'match', 'planner'];
    if (scope === 'exam' || scope === 'predictor') return ['calendar', 'predictors', 'planner'];
    if (scope === 'scholarship') return ['grants', 'costs', 'loans', 'planner'];
    return ['match', 'career', 'calendar', 'planner'];
}
const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600';
const actionClass = `inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-xl border border-line bg-white px-3 py-2 text-center text-sm font-bold text-navy-700 hover:bg-navy-50 ${focus}`;
const baseDirectories = ['college', 'course', 'exam'] as const;

export function SearchScopeNavigation({ term, scope }: { term: string; scope?: SearchEntityType }) {
    return (
        <nav aria-label="Filter search by content type" className="rounded-panel border border-line bg-white p-3 shadow-card sm:p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-sm font-extrabold text-navy-900">Search in</h2>
                <p className="text-xs text-ink-soft">Choose a category or keep all results.</p>
            </div>
            <ul className="mt-3 flex min-w-0 flex-wrap gap-2">
                {[{type: undefined, label: 'All'}, ...SEARCH_SCOPES].map((item) => {
                    const selected = scope === item.type;
                    return <li key={item.type ?? 'all'} className="min-w-0">
                        <Link href={searchResultsHref(term, item.type)} aria-current={selected ? 'page' : undefined}
                            className={`inline-flex min-h-11 items-center rounded-xl border px-3 text-sm font-bold ${focus} ${selected ? 'border-navy bg-navy text-white' : 'border-line bg-white text-navy-700 hover:bg-navy-50'}`}>
                            {item.label}
                        </Link>
                    </li>;
                })}
            </ul>
        </nav>
    );
}

function ResultCard({ hit }: { hit: SearchHit }) {
    const info = searchScopeInfo(hit.type);
    const fields = searchResultFields(hit);
    const compareHref = comparisonResultHref(hit);
    const compareSlug = comparisonResultSlug(hit);
    return (
        <article className="flex h-full min-w-0 flex-col rounded-2xl border border-line bg-white transition hover:border-navy-200 hover:shadow-sm">
            <Link href={hit.url} className={`group flex min-h-24 min-w-0 flex-1 items-start gap-3 rounded-2xl p-3 sm:p-4 ${focus}`}>
                <IconTile icon={info?.icon ?? 'Search'} tone="navy" size="sm" />
                <div className="min-w-0 flex-1">
                    <div className="mb-1 flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-navy-50 px-2 py-0.5 text-[11px] font-bold text-navy-700">{info?.singular ?? 'Result'}</span>
                        {hit.promoted && <span className="rounded-full bg-orange-50 px-2 py-0.5 text-[11px] font-bold text-orange-700">Editorial suggestion</span>}
                    </div>
                    <h3 className="min-w-0 break-words text-base font-extrabold leading-snug text-navy-900 [overflow-wrap:anywhere] group-hover:text-navy-600">{hit.label}</h3>
                    {fields.length > 0 && <dl className="mt-3 grid min-w-0 gap-x-3 gap-y-2 min-[390px]:grid-cols-2">
                        {fields.map(({ label, value }) => <div key={label} className="min-w-0">
                            <dt className="text-[11px] font-semibold text-ink-soft">{label}</dt>
                            <dd className={`break-words text-xs leading-snug [overflow-wrap:anywhere] ${value ? 'font-semibold text-ink' : 'text-ink-soft'}`}>{value ?? 'Not recorded'}</dd>
                        </div>)}
                    </dl>}
                </div>
                <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-navy-500" aria-hidden />
            </Link>
            {compareHref && compareSlug && <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-line p-3 sm:px-4">
                <SearchComparisonCandidate slug={compareSlug} name={hit.label} />
                <Link href={compareHref} aria-label={`Compare ${hit.label}`}
                    className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg text-xs font-bold text-navy-700 hover:underline ${focus}`}>
                    <GitCompare className="h-4 w-4 shrink-0" aria-hidden /> Compare this college
                </Link>
            </div>}
        </article>
    );
}

function DecisionTools({ scope, term }: { scope?: SearchEntityType; term: string }) {
    return (
        <aside aria-labelledby="search-next-step" className="min-w-0 rounded-panel border border-line bg-white p-4 shadow-card">
            <p className="text-xs font-bold uppercase tracking-wide text-navy-600">Next step</p>
            <h2 id="search-next-step" className="mt-1 text-lg font-extrabold text-navy-900">Turn research into a plan</h2>
            <p className="mt-1 text-xs leading-relaxed text-ink-soft">These tools are available regardless of the search result.</p>
            <ul className="mt-3 space-y-2">
                {toolKeys(scope, term).map((key) => {
                    const tool = TOOLS[key];
                    return <li key={key}>
                        <Link href={tool.href} className={`group flex min-h-11 min-w-0 items-start gap-2.5 rounded-xl border border-line p-3 hover:bg-navy-50 ${focus}`}>
                            <IconTile icon={tool.icon} tone="navy" size="sm" />
                            <span className="min-w-0 flex-1">
                                <span className="block break-words text-sm font-bold text-navy-800">{tool.label}</span>
                                <span className="mt-1 block text-xs leading-relaxed text-ink-soft">{tool.detail}</span>
                            </span>
                            <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-navy-500" aria-hidden />
                        </Link>
                    </li>;
                })}
            </ul>
        </aside>
    );
}
const SOURCE_GUIDES = {
    notices: { label: 'Institution admission notices', href: '/institution-admission-notices' },
    recognition: { label: 'Institution verification', href: '/institution-verification' },
    exams: { label: 'Official exam resources', href: '/official-exam-resources' },
    calendar: { label: 'Source-linked date calendar', href: '/admission-calendar' },
    counselling: { label: 'Official counselling authorities', href: '/counselling-authorities' },
    funding: { label: 'Official education funding', href: '/education-funding' },
    scholarships: { label: 'Source-linked scholarship finder', href: '/scholarship-finder' },
    josaa: { label: 'JoSAA historical ranks', href: '/josaa-cutoffs' },
    josaaIiitGfti: { label: 'JoSAA IIIT/GFTI historical ranks', href: '/josaa-iiit-gfti-historical-ranks' },
    josaaNit: { label: 'JoSAA NIT historical ranks', href: '/josaa-nit-historical-ranks' },
    neet: { label: 'MCC UG historical records', href: '/neet-historical-ranks' },
    mba: { label: 'Official MBA admission policies', href: '/mba-admission-policies' },
    wbjee: { label: 'WBJEE historical opening & closing ranks', href: '/wbjee-historical-ranks' },
    maharashtra: { label: 'Maharashtra CAP historical state merit', href: '/maharashtra-cap-cutoffs' },
    maharashtraHealth: { label: 'Maharashtra medical and AYUSH historical cutoffs', href: '/maharashtra-health-historical-cutoffs' },
    telangana: { label: 'Telangana EAPCET historical cutoffs', href: '/telangana-eapcet-cutoffs' },
    gujarat: { label: 'Gujarat ACPC historical cutoffs', href: '/gujarat-acpc-cutoffs' },
    tnea: { label: 'Tamil Nadu TNEA vocational archive', href: '/tnea-vocational-cutoffs' },
    karnatakaPgcet: { label: 'Karnataka PGCET MBA/MCA historical ranks', href: '/karnataka-pgcet-historical-ranks' },
    karnataka: { label: 'Karnataka KCET historical ranks', href: '/karnataka-kcet-cutoffs' },
    kerala: { label: 'Kerala KEAM historical ranks', href: '/kerala-keam-cutoffs' },
    keralaArchitecture: { label: 'Kerala CEE architecture historical ranks', href: '/kerala-architecture-historical-ranks' },
    keralaPharmacy: { label: 'Kerala CEE B.Pharm historical ranks', href: '/kerala-pharmacy-historical-ranks' },
    jenpasUg: { label: 'JENPAS UG historical ranks', href: '/jenpas-ug-historical-ranks' },
    jecaMca: { label: 'JECA MCA historical ranks', href: '/jeca-mca-historical-ranks' },
    wbjeePharmacy: { label: 'WBJEE Pharmacy historical ranks', href: '/wbjee-pharmacy-historical-ranks' },
    anmGnm: { label: 'ANM/GNM historical nursing ranks', href: '/anm-gnm-historical-ranks' },
    jemscn: { label: 'JEMScN MSc nursing historical ranks', href: '/jemscn-historical-ranks' },
    jelet: { label: 'JELET lateral-entry historical ranks', href: '/jelet-lateral-entry-historical-ranks' },
    tamilNaduMba: { label: 'Tamil Nadu MBA historical rank cutoffs', href: '/tamil-nadu-mba-historical-ranks' },
    tamilNaduMca: { label: 'Tamil Nadu MCA historical rank cutoffs', href: '/tamil-nadu-mca-historical-ranks' },
    tamilNaduMcaMarks: { label: 'Tamil Nadu MCA TANCET mark cutoffs', href: '/tamil-nadu-mca-historical-marks' },
    maharashtraUgManagement: { label: 'Maharashtra UG management historical merit cutoffs', href: '/maharashtra-ug-management-historical-merit' },
    maharashtraBca: { label: 'Maharashtra BCA/integrated MCA historical merit cutoffs', href: '/maharashtra-bca-historical-merit' },
    maharashtraUgManagementState: { label: 'Maharashtra management State-seat merit cutoffs', href: '/maharashtra-ug-management-state-historical-merit' },
    maharashtraBcaState: { label: 'Maharashtra BCA/integrated MCA State-seat merit cutoffs', href: '/maharashtra-bca-state-historical-merit' },
    keralaAyushAllied: { label: 'Kerala CEE AYUSH/allied historical ranks', href: '/kerala-ayush-allied-historical-ranks' },
    keralaMedical: { label: 'Kerala CEE MBBS/BDS historical ranks', href: '/kerala-medical-historical-ranks' },
    keralaPgMedical: { label: 'Kerala CEE PG medical last ranks', href: '/kerala-pg-medical-historical-ranks' },
    keralaPgDental: { label: 'Kerala CEE PG dental last ranks', href: '/kerala-pg-dental-historical-ranks' },
    keralaLlm: { label: 'Kerala CEE LL.M last ranks', href: '/kerala-llm-historical-ranks' },
    keralaPgNursing: { label: 'Kerala CEE PG nursing last ranks', href: '/kerala-pg-nursing-historical-ranks' },
    odisha: { label: 'Odisha OJEE historical ranks', href: '/odisha-ojee-cutoffs' },
    bihar: { label: 'Bihar UGEAC historical ranks', href: '/bihar-ugeac-cutoffs' },
    mp: { label: 'Madhya Pradesh DTE historical ranks', href: '/mp-dte-cutoffs' },
    ap: { label: 'Andhra Pradesh EAPCET historical ranks', href: '/ap-eapcet-cutoffs' },
    chhattisgarh: { label: 'Chhattisgarh DTE historical ranks', href: '/chhattisgarh-dte-cutoffs' },
    punjab: { label: 'Punjab PTU historical ranks', href: '/punjab-ptu-cutoffs' },
    haryana: { label: 'Haryana HSTES historical ranks', href: '/haryana-hstes-cutoffs' },
    himachal: { label: 'Himachal HPCET historical cutoff values', href: '/himachal-hpcet-cutoffs' },
    ipuMba: { label: 'GGSIPU MBA historical ranks', href: '/ipu-mba-historical-ranks' },
    ipuBtech: { label: 'GGSIPU B.Tech historical ranks', href: '/ipu-btech-historical-ranks' },
    delhi: { label: 'JAC Delhi historical ranks', href: '/jac-delhi-cutoffs' },
    nift: { label: 'NIFT UG historical ranks', href: '/nift-ug-historical-ranks' },
    niftPg: { label: 'NIFT PG historical ranks', href: '/nift-pg-historical-ranks' },
    uceed: { label: 'UCEED B.Des historical ranks', href: '/uceed-bdes-historical-ranks' },
    ccmt: { label: 'CCMT GATE historical scores', href: '/ccmt-gate-historical-scores' },
    ccmn: { label: 'CCMN JAM historical results', href: '/ccmn-jam-historical-results' },
    historical: { label: 'All historical rank source guides', href: '/historical-admission-ranks' },
} as const;
type GuideKey = keyof typeof SOURCE_GUIDES;

function OfficialSourceGuides({ term, scope }: { term: string; scope?: SearchEntityType }) {
    // Only exact editorial topics or actual user-selected scope influence
    // these static navigation links. They aren't fuzzy matches or live results.
    const topic = publicSearchTopic(term);
    // Presentation-only exact normalization. Never alters the analytics
    // allowlist, logs the query, or turns this navigation into a search hit.
    const exactGuideTopic = term.trim().toLowerCase().replace(/\s+/g, ' ');
    let keys: GuideKey[] = scope === 'scholarship' ? ['scholarships', 'funding']
        : scope === 'exam' || scope === 'predictor' ? ['exams', 'calendar', 'historical']
        : scope === 'college' || scope === 'city' || scope === 'state' ? ['recognition', 'notices']
        : scope === 'course' ? ['notices', 'recognition'] : ['notices', 'calendar', 'funding'];
    if (!scope || ['exam', 'predictor'].includes(scope)) {
        if (topic === 'JEE Main') keys = ['josaaNit', 'josaaIiitGfti', 'josaa', 'exams', 'calendar'];
        if (['josaa iiit','josaa gfti','iiit cse','gfti cse','iiit ece','gfti ece','iiit mechanical','gfti mechanical','gfti electrical','iiit eee','gfti eee'].includes(exactGuideTopic)) keys = ['josaaIiitGfti','josaaNit','historical'];
        if (['josaa nit','nit cse','nit ece','nit historical ranks'].includes(exactGuideTopic)) keys = ['josaaNit','josaaIiitGfti','historical'];
        if (topic === 'NEET UG') keys = ['neet', 'exams', 'counselling'];
        if (exactGuideTopic === 'wbjee') keys = ['wbjee', 'exams', 'counselling'];
        if (exactGuideTopic === 'mht cet') keys = ['maharashtra', 'exams', 'counselling'];
        if (['maharashtra mbbs','maharashtra bds','maharashtra bams','maharashtra medical','maharashtra neet','maharashtra ayush'].includes(exactGuideTopic)) keys = ['maharashtraHealth', 'neet', 'counselling'];
        if (exactGuideTopic === 'telangana eapcet') keys = ['telangana', 'exams', 'counselling'];
        if (exactGuideTopic === 'gujarat acpc') keys = ['gujarat', 'exams', 'counselling'];
        if (exactGuideTopic === 'tnea vocational') keys = ['tnea', 'exams', 'counselling'];
        if (['karnataka pgcet','kea pgcet','karnataka pgcet mba','karnataka pgcet mca'].includes(exactGuideTopic)) keys = ['karnatakaPgcet','exams','counselling'];
        if (exactGuideTopic === 'karnataka kcet' || exactGuideTopic === 'kcet') keys = ['karnataka', 'exams', 'counselling'];
        if (exactGuideTopic === 'kerala keam' || exactGuideTopic === 'keam') keys = ['kerala', 'exams', 'counselling'];
        if (['kerala architecture','kerala b.arch','kerala barch','keam architecture','keam b.arch'].includes(exactGuideTopic)) keys = ['keralaArchitecture','exams','counselling'];
        if (['kerala pharmacy','kerala b.pharm','kerala bpharm','keam pharmacy','keam b.pharm','keam bpharm'].includes(exactGuideTopic)) keys = ['keralaPharmacy','exams','counselling'];
        if (['jenpas','jenpas ug','jenpas-ug'].includes(exactGuideTopic)) keys = ['jenpasUg','exams','counselling'];
        if (['jeca','jeca mca','wbjeca','wb jeca'].includes(exactGuideTopic)) keys = ['jecaMca','exams','counselling'];
        if (['wbjee pharmacy','wbjee b.pharm','wbjee bpharm','wbjee pharm.d','wbjee pharmd'].includes(exactGuideTopic)) keys = ['wbjeePharmacy','exams','counselling'];
        if (['anm','gnm','anm gnm','anm/gnm','wbjee anm','wbjee gnm'].includes(exactGuideTopic)) keys = ['anmGnm','exams','counselling'];
        if (['jemscn','jemscn msc nursing','wbjee jemscn'].includes(exactGuideTopic)) keys = ['jemscn','exams','counselling'];
        if (['jelet','jelet lateral entry','wbjee jelet'].includes(exactGuideTopic)) keys = ['jelet','exams','counselling'];
        if (['tamil nadu mba','tn mba','tamil nadu mba cutoff'].includes(exactGuideTopic)) keys = ['tamilNaduMba','mba','counselling'];
        if (['tamil nadu mca','tn mca','tamil nadu mca cutoff'].includes(exactGuideTopic)) keys = ['tamilNaduMca','exams','counselling'];
        if (['tamil nadu mca marks','tn mca marks','tancet mca marks','tamil nadu mca mark cutoff','tancet mca mark cutoff'].includes(exactGuideTopic)) keys = ['tamilNaduMcaMarks','tamilNaduMca','exams'];
        if (['maharashtra bba','maharashtra bms','maharashtra bbm','maharashtra integrated mba','mah bba','mah bms'].includes(exactGuideTopic)) keys = ['maharashtraUgManagement','exams','counselling'];
        if (['maharashtra bca','maharashtra integrated mca','mah bca','mah integrated mca'].includes(exactGuideTopic)) keys = ['maharashtraBca','exams','counselling'];
        if (['maharashtra bba state','maharashtra bms state','maharashtra bba state quota','mah bba state','maharashtra bba home university','maharashtra integrated mba state'].includes(exactGuideTopic)) keys = ['maharashtraUgManagementState','maharashtraUgManagement','counselling'];
        if (['maharashtra bca state','maharashtra bca state quota','mah bca state','maharashtra bca home university','maharashtra integrated mca state'].includes(exactGuideTopic)) keys = ['maharashtraBcaState','maharashtraBca','counselling'];
        if (['kerala ayush','kerala allied','kerala bams','kerala bhms','kerala agriculture','keam ayush','keam allied'].includes(exactGuideTopic)) keys = ['keralaAyushAllied','exams','counselling'];
        if (['kerala mbbs','kerala bds','kerala medical','kerala neet','keam mbbs','keam bds'].includes(exactGuideTopic)) keys = ['keralaMedical','neet','counselling'];
        if (['kerala pg medical','kerala medical pg','kerala neet pg','kerala md','kerala ms','kerala postgraduate medical'].includes(exactGuideTopic)) keys = ['keralaPgMedical','counselling'];
        if (['kerala pg dental','kerala dental pg','kerala neet mds','kerala mds','kerala postgraduate dental'].includes(exactGuideTopic)) keys = ['keralaPgDental','counselling'];
        if (['kerala llm','kerala ll.m','kerala master of laws','kerala cee llm'].includes(exactGuideTopic)) keys = ['keralaLlm','counselling'];
        if (['kerala pg nursing','kerala nursing pg','kerala msc nursing','kerala m.sc nursing','kerala postgraduate nursing'].includes(exactGuideTopic)) keys = ['keralaPgNursing','counselling'];
        if (exactGuideTopic === 'odisha ojee' || exactGuideTopic === 'ojee') keys = ['odisha', 'exams', 'counselling'];
        if (exactGuideTopic === 'bihar ugeac' || exactGuideTopic === 'ugeac') keys = ['bihar', 'exams', 'historical'];
        if (exactGuideTopic === 'mp dte' || exactGuideTopic === 'madhya pradesh dte') keys = ['mp', 'exams', 'historical'];
        if (exactGuideTopic === 'ap eapcet' || exactGuideTopic === 'andhra pradesh eapcet') keys = ['ap', 'exams', 'historical'];
        if (exactGuideTopic === 'chhattisgarh dte' || exactGuideTopic === 'cg dte') keys = ['chhattisgarh', 'exams', 'historical'];
        if (exactGuideTopic === 'punjab ptu' || exactGuideTopic === 'ikgptu') keys = ['punjab', 'exams', 'historical'];
        if (exactGuideTopic === 'haryana hstes' || exactGuideTopic === 'hstes') keys = ['haryana', 'exams', 'historical'];
        if (exactGuideTopic === 'himachal hpcet' || exactGuideTopic === 'hpcet') keys = ['himachal', 'exams', 'historical'];
        if (['ggsipu mba','ipu mba','ggsipu mba cat','ggsipu mba cmat','ggsipu mba cet'].includes(exactGuideTopic)) keys = ['ipuMba','exams','historical'];
        if (['ggsipu b.tech','ggsipu btech','ipu b.tech','ipu btech','ggsipu engineering','ipu engineering'].includes(exactGuideTopic)) keys = ['ipuBtech','exams','historical'];
        if (exactGuideTopic === 'jac delhi') keys = ['delhi', 'exams', 'historical'];
        if (exactGuideTopic === 'nift ug') keys = ['nift', 'exams', 'historical'];
        if (['nift pg','nift postgraduate'].includes(exactGuideTopic)) keys = ['niftPg','nift','historical'];
        if (exactGuideTopic === 'uceed' || exactGuideTopic === 'uceed b.des') keys = ['uceed', 'exams', 'historical'];
        if (exactGuideTopic === 'ccmt' || exactGuideTopic === 'ccmt gate') keys = ['ccmt', 'exams', 'historical'];
        if (exactGuideTopic === 'ccmn' || exactGuideTopic === 'ccmn jam') keys = ['ccmn', 'exams', 'historical'];
    }
    if ((!scope || scope === 'course') && topic === 'MBA') keys = ['mba', 'notices', 'recognition'];
    return <div className="rounded-xl border border-navy-100 bg-navy-50/60 p-3 text-left">
        <h3 className="text-sm font-bold text-navy-900">Explore official source guides</h3>
        <p className="mt-1 text-xs leading-relaxed text-ink-soft">Independent navigation guides, not matches for your query. Check issuer notices for current rules and dates.</p>
        <div className="mt-2 flex flex-wrap gap-2">{keys.map((key) => <Link key={key} href={SOURCE_GUIDES[key].href} className={actionClass}>{SOURCE_GUIDES[key].label}</Link>)}</div>
    </div>;
}
function GroupJumpNavigation({ groups }: { groups: ReturnType<typeof visibleSearchGroups> }) {
    if (groups.length === 0) return null;
    return <nav aria-label="Jump to displayed result groups" className="mt-3 border-t border-line pt-3">
        <ul className="flex min-w-0 flex-wrap gap-2">
            {groups.map((group, index) => <li key={group.label}>
                <Link href={`#search-results-group-${index}`} className={actionClass}>{group.label === 'Suggested' ? 'Editorial suggestions' : group.label} <span className="rounded-full bg-navy-50 px-2 py-0.5 text-xs tabular-nums">{group.hits.length}</span></Link>
            </li>)}
        </ul>
    </nav>;
}
function SearchExamples({ term, scope, examples }: { term: string; scope?: SearchEntityType; examples: readonly string[] }) {
    const suggestions = scopedSearchExamples(examples, scope).filter((example) => example.toLowerCase() !== term.toLowerCase());
    return suggestions.length > 0 ? (
        <div className="space-y-2">
            <p className="text-xs font-bold text-ink-soft">Try these search examples</p>
            <ul className="flex flex-wrap gap-2">{suggestions.map((example) => <li key={example}>
                <Link href={searchResultsHref(example, scope)} className={actionClass}>{example}</Link>
            </li>)}</ul>
        </div>
    ) : null;
}

export function SearchResultsView({ term, scope, result, examples }: {
    term: string; scope?: SearchEntityType; result: SearchResponse | null; examples: readonly string[];
}) {
    const scopeInfo = searchScopeInfo(scope);
    const groups = visibleSearchGroups(result?.groups ?? [], scope);
    const count = groups.reduce((sum, group) => sum + group.hits.length, 0);
    const editorialCount = groups.find((group) => group.label === 'Suggested')?.hits.length ?? 0;
    const catalogueCount = count - editorialCount;
    const countLabel = [
        ...(catalogueCount ? [`${catalogueCount} catalogue match${catalogueCount === 1 ? '' : 'es'}`] : []),
        ...(editorialCount ? [`${editorialCount} editorial suggestion${editorialCount === 1 ? '' : 's'}`] : []),
    ].join(' · ');
    const unavailable = result?.unavailable === true;
    const withheld = result && result.total > count;
    const validInput = term.length >= 2;
    const comparisonNames = Object.fromEntries(groups.flatMap(group => group.hits.flatMap(hit => {
        const slug = comparisonResultSlug(hit);
        return slug ? [[slug, hit.label] as const] : [];
    })));
    const hasComparisonCandidates = validInput && Object.keys(comparisonNames).length > 0;
    const summary = unavailable ? count ? `${countLabel} (partial results)` : 'Search temporarily unavailable'
        : count ? countLabel : withheld ? 'No usable result links' : 'No matches found';
    const content = (
        <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
            <div className="min-w-0 space-y-4">
                {!validInput ? (
                    <section className="rounded-panel border border-line bg-white p-5 shadow-card sm:p-6" aria-labelledby="search-start">
                        <h2 id="search-start" className="text-xl font-extrabold text-navy-900">{term ? 'Enter at least two characters' : 'Start your research'}</h2>
                        <p className="mt-2 text-sm leading-relaxed text-ink-soft">{term ? 'Try a full name, abbreviation or city. Choose a category to narrow the search.' : 'Search by college, course, exam, location or topic. You can narrow the search to any of the categories above.'}</p>
                        <div className="mt-4"><OfficialSourceGuides term={term} scope={scope} /></div>
                        <div className="mt-4"><SearchExamples term={term} scope={scope} examples={examples} /></div>
                        <div className="mt-4 flex flex-wrap gap-2">
                            {scopeInfo ? <Link href={searchDirectoryHref(scopeInfo.type, '')} className={actionClass}>Browse {scopeInfo.label}</Link>
                                : baseDirectories.map((type) => <Link key={type} href={searchDirectoryHref(type, '')} className={actionClass}>Browse {searchScopeInfo(type)?.label}</Link>)}
                        </div>
                    </section>
                ) : (
                    <>
                        <section aria-labelledby="search-result-summary" className="min-w-0 rounded-panel border border-line bg-white p-4 shadow-card">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                                <div className="min-w-0">
                                    <p className="text-xs font-bold uppercase tracking-wide text-navy-600">{scopeInfo?.label ?? 'All categories'}</p>
                                    <h2 id="search-result-summary" className="mt-1 text-xl font-extrabold text-navy-900"><span role="status">{summary}</span></h2>
                                    <p className="mt-1 text-xs leading-relaxed text-ink-soft">Counts are the results displayed from this bounded search, not all directory records. Editorial suggestions are separate; catalogue details are recorded information, not independent verification.</p>
                                    {!unavailable && catalogueCount === 0 && editorialCount > 0 && <p className="mt-2 text-xs font-semibold text-ink-soft">No matching catalogue records are shown; only separate editorial suggestions are available.</p>}
                                    {withheld && count > 0 && <p className="mt-1 text-xs text-ink-soft">Some result destinations are not usable in this view and are not included in the displayed count.</p>}
                                </div>
                                {scopeInfo && <Link href={searchDirectoryHref(scopeInfo.type, term)} className={actionClass}>Browse {scopeInfo.label} <ArrowRight className="h-4 w-4" aria-hidden /></Link>}
                            </div>
                            <GroupJumpNavigation groups={groups} />
                        </section>
                        {unavailable && <div role="alert" className="flex min-w-0 items-start gap-3 rounded-panel border border-amber-200 bg-amber-50 p-4 text-amber-900">
                            <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
                            <div className="min-w-0 flex-1">
                                <p className="font-bold">The catalogue could not be fully searched.</p>
                                <p className="mt-1 text-sm">This is not evidence that a college, course or other record is missing. Retry shortly or browse a directory.</p>
                                <a href={searchResultsHref(term, scope)} className="mt-2 inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-bold underline">Retry this search</a>
                            </div>
                        </div>}
                        {hasComparisonCandidates && <SearchComparisonSummary />}
                        {count === 0 && !unavailable ? (
                            <section className="min-w-0 rounded-panel border border-line bg-white p-5 text-center shadow-card sm:p-7">
                                <SearchX className="mx-auto h-9 w-9 text-navy-500" aria-hidden />
                                <h2 className="mt-3 break-words text-lg font-extrabold text-navy-900 [overflow-wrap:anywhere]">{withheld ? 'Result destinations are not available' : `No ${scopeInfo?.label.toLowerCase() ?? 'results'} match “${term}”`}</h2>
                                <p className="mx-auto mt-2 max-w-lg text-sm text-ink-soft">{withheld ? 'Try another search or browse the directory for a published result.' : 'Try a shorter name, abbreviation, or a different category. A record may not be published yet.'}</p>
                                <div className="mt-4 flex flex-wrap justify-center gap-2">
                                    {scope && <Link href={searchResultsHref(term)} className={actionClass}>Search all categories</Link>}
                                    <Link href={scope ? searchDirectoryHref(scope, '') : '/colleges'} className={actionClass}>Browse directory without keyword</Link>
                                </div>
                                <div className="mt-4"><OfficialSourceGuides term={term} scope={scope} /></div>
                                <div className="mt-4 text-left"><SearchExamples term={term} scope={scope} examples={examples} /></div>
                            </section>
                        ) : groups.map((group, index) => (
                            <section key={`${group.type}-${group.label}-${index}`} id={`search-results-group-${index}`} aria-labelledby={`search-results-heading-${index}`} className="min-w-0 scroll-mt-28 space-y-3">
                                <div className="flex min-w-0 flex-wrap items-end justify-between gap-2">
                                    <div className="min-w-0">
                                        <h2 id={`search-results-heading-${index}`} className="break-words text-lg font-extrabold text-navy-900">{group.label === 'Suggested' ? 'Editorial suggestions' : searchScopeInfo(group.type)?.label ?? group.label}</h2>
                                        <p className="mt-0.5 text-xs text-ink-soft">{group.hits.length} {group.label === 'Suggested' ? 'editorial suggestion' + (group.hits.length === 1 ? '' : 's') + ' · editor-selected destinations, not a ranking' : 'displayed catalogue match' + (group.hits.length === 1 ? '' : 'es')}</p>
                                    </div>
                                    {group.label !== 'Suggested' && <div className="flex flex-wrap gap-2">
                                        {!scope && <Link href={searchResultsHref(term, group.type)} className={actionClass}>Search only {group.label.toLowerCase()}</Link>}
                                        <Link href={searchDirectoryHref(group.type, term)} className={actionClass}>View directory <ArrowRight className="h-4 w-4" aria-hidden /></Link>
                                    </div>}
                                </div>
                                <ul className="grid min-w-0 gap-3 sm:grid-cols-2">
                                    {group.hits.map((hit, hitIndex) => <li key={`${hit.type}-${hit.id}-${hitIndex}`} className="min-w-0"><ResultCard hit={hit} /></li>)}
                                </ul>
                            </section>
                        ))}
                        {count === 0 && unavailable && <div className="space-y-3">
                            <div className="flex flex-wrap gap-2">
                                {baseDirectories.map((type) => <Link key={type} href={searchDirectoryHref(type, '')} className={actionClass}>Browse {searchScopeInfo(type)?.label}</Link>)}
                            </div>
                            <OfficialSourceGuides term={term} scope={scope} />
                        </div>}
                        {count > 0 && catalogueCount === 0 && <OfficialSourceGuides term={term} scope={scope} />}
                    </>
                )}
            </div>
            <div className="min-w-0 space-y-3">
                <DecisionTools scope={scope} term={term} />
                {validInput && catalogueCount > 0 && <OfficialSourceGuides term={term} scope={scope} />}
            </div>
        </div>
    );
    return hasComparisonCandidates ? <SearchComparisonProvider names={comparisonNames}>{content}</SearchComparisonProvider> : content;
}
