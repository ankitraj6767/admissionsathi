import type { Metadata } from 'next';
import { PageHeader } from '@/components/shared/page-header';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { JeeAdvancedRankEstimator } from '@/components/predictors/jee-advanced-rank-estimator';
import { buildMetadata } from '@/lib/seo/metadata';

export const metadata: Metadata = buildMetadata({
    title: 'Official Rank Evidence and JEE Advanced Score Range',
    description: 'Compare official JEE Advanced 2021–2026 CRL score anchors and explore verified historical counselling records for engineering, medical, management and law.',
    path: '/rank-evidence',
});

const routes = [
    { anchor: 'rank-jee-main', shortcut: 'JEE Main', title: 'JEE Main College Predictor', summary: 'Use JoSAA 2026 opening and closing ranks for NITs, IIITs and GFTIs. Match rank list (CRL/category), seat type, gender pool, home-state quota and round. NTA session-normalised scores are not a direct marks-to-AIR conversion.',
      pages: [{ href:'/jee-main-historical-rank-match', label:'JEE Main exact historical rank match' }, { href: '/josaa-nit-historical-ranks', label: 'NIT historical ranks' }, { href:'/josaa-final-stage-backtest',label:'JoSAA final-stage held-out historical interval audit' }, { href: '/josaa-iiit-gfti-historical-ranks', label: 'IIIT/GFTI historical ranks' }, { href: '/jac-delhi-cutoffs', label: 'JAC Delhi ranks' }, {href:'/mp-dte-full-2025-historical-ranks',label:'Separate MP DTE full 2025 B.Tech historical source archive'}] },
    { anchor: 'rank-neet-ug', shortcut: 'NEET UG', title: 'NEET UG College Predictor', summary: 'Use MCC official counselling allotment evidence and state-specific historical ranks. Match counselling authority, course, quota, category and round. NTA 2026 also published aggregate score-count anchors for bounded historical AIR evidence; no calibrated future model is asserted.',
      pages: [{ href:'/neet-ug-score-evidence', label:'NTA historical score and AIR bounds' }, { href:'/neet-ug-2025-rank-anchors',label:'NTA 2025 strict aggregate AIR anchor bounds' },{ href:'/neet-ug-mcc-historical-ranks', label:'MCC national UG Round 1 historical ranks' }, { href:'/neet-ug-mcc-round2-historical-ranks', label:'MCC UG Round 2 fresh and upgraded ranks' }, { href: '/neet-ug-mcc-second-special-stray-ranks', label: 'MCC UG second special stray MBBS ranks' }, { href: '/neet-historical-ranks', label: 'MCC UG counselling guide' }, { href: '/kerala-medical-first-phase-historical-ranks', label: 'Kerala First Phase and separate Second Phase self-financing ranks' }, { href: '/kerala-medical-historical-ranks', label: 'Kerala historical ranks' }, { href:'/gujarat-medical-historical-ranks', label:'Gujarat compiled historical medical last ranks' }, { href:'/gujarat-medical-historical-drift', label:'Gujarat exact 2025–2026 historical rank changes' }, { href:'/andhra-medical-historical-ranks', label:'Andhra Pradesh MBBS CQ official historical last ranks' }, { href:'/bihar-ugmac-historical-ranks', label:'Bihar UGMAC 2026 first-round historical NEET AIR' }, { href:'/bihar-ugmac-ayush-historical-ranks', label:'Separate Bihar UGMAC AYUSH six-round source ranks' }, { href:'/bihar-ugmac-stray-historical-ranks', label:'Separate Bihar UGMAC late-round historical source ranks' }, { href:'/maharashtra-private-medical-historical-cutoffs', label:'Maharashtra private MBBS/BDS historical AIR and marks' }, { href:'/maharashtra-private-ayush-historical-cutoffs', label:'Maharashtra private BAMS/BHMS historical AIR and marks' }, { href:'/maharashtra-pt-historical-cutoffs', label:'Maharashtra literal P.T. historical AIR and marks' }, { href:'/bihar-ugmac-round2-historical-ranks', label:'Bihar UGMAC Round 2 separate published rank fields' }, { href:'/bihar-ugmac-round3-historical-ranks', label:'Bihar UGMAC Round 3 separate published rank fields' }, { href:'/mp-medical-round1-historical-ranks', label:'MP DME first-round historical medical rank ranges' }, { href:'/mp-medical-round2-historical-ranks', label:'MP DME revised Round 2 historical medical rank ranges' }, { href:'/chhattisgarh-medical-historical-ranks', label:'Chhattisgarh DME 2026 Round 1 historical State Rank ranges' }] },
    { anchor: 'rank-neet-pg', shortcut: 'NEET PG', title: 'NEET PG College Predictor', summary: 'Use historical MD/MS/DNB allotment records from MCC or exact state-rank evidence. Do not mix NEET-PG AIR with state merit lists or apply a national conversion without evidence.',
      pages: [{ href: '/neet-pg-mcc-historical-ranks', label: 'MCC national PG historical ranks' }, { href:'/neet-pg-mcc-round2-historical-ranks',label:'MCC PG Round 2 fresh and upgraded ranks' }, { href:'/neet-pg-historical-qualification',label:'NBEMS 2025 original and revised qualification thresholds' }, { href: '/kerala-pg-medical-first-phase-historical-ranks', label: 'Kerala PG official First Phase historical last ranks' }, { href:'/kerala-pg-dental-first-phase-historical-ranks', label:'Kerala PG dental First Phase official last ranks' }, { href:'/kerala-pg-dental-historical-ranks',label:'Separate Kerala PG dental Second Phase official last ranks' }, { href:'/kerala-pg-nursing-first-phase-historical-ranks',label:'Kerala PG Nursing First Phase official last ranks' }, {href:'/kerala-pg-nursing-historical-ranks',label:'Separate Kerala PG Nursing Second Phase official last ranks'}, { href: '/kerala-pg-medical-historical-ranks', label: 'Kerala PG historical ranks' }, {href:'/bihar-pgmac-historical-ranks',label:'Bihar PGMAC postgraduate literal rank evidence'}, {href:'/bihar-pgmac-round2-historical-ranks',label:'Separate revised Bihar PGMAC Round 2 source ranks'}, {href:'/bihar-pgdac-historical-ranks',label:'Separate Bihar PGDAC postgraduate dental source ranks'}, {href:'/bihar-pgmac-ayush-historical-ranks',label:'Separate Bihar PGMAC AYUSH AIAPGET source ranks'},{ href:'/official-medical-pg-programmes',label:'Separate NMC programme intake matrix' }], official: { href:'https://mcc.nic.in/document/final-allotment-result-for-pg-2026-round-2/', label:'MCC PG 2026 Round 2 official result' } },
    { anchor: 'rank-cuet', shortcut: 'CUET', title: 'CUET College Predictor', summary: 'Compare the exact programme-specific CUET score and category in the relevant university allocation round. Different subject combinations or selection routes are not a single national rank.',
      pages: [{ href:'/du-cuet-historical-scores', label:'University of Delhi 2026 historical score explorer' }, { href:'/bhu-cuet-historical-scores', label:'BHU 2026 Regular Round-1 official minimum scores' }, { href:'/bhu-cuet-round2-historical-scores', label:'BHU 2026 separate Regular Round-2 official minimum scores' }, { href:'/bhu-cuet-round3-historical-scores', label:'BHU 2026 separate Regular Round-3 official minimum scores' }, { href:'/bhu-cuet-round4-historical-scores', label:'BHU 2026 separate Regular Round-4 official minimum scores' }, { href:'/bhu-cuet-mopup1-historical-scores', label:'BHU 2026 separate MOP-UP Round-1 minimum scores' }, { href:'/bhu-cuet-mopup2-historical-scores', label:'BHU 2026 separate MOP-UP Round-2 minimum scores' }, { href:'/bhu-cuet-spot2-historical-scores', label:'BHU 2026 separate SPOT Round 2 minimum scores' }, { href:'/bhu-cuet-spot1-historical-scores', label:'BHU 2026 separate Spot Round 1 minimum scores' }, { href:'/du-cuet-economics-yearly-evidence',label:'DU Economics 2025–2026 official yearly score evidence' }, { href:'/du-cuet-pg-historical-scores',label:'Separate DU CUET PG 2026 official allocation scores' }], official:{ href:'https://admission.uod.ac.in/userfiles/17072026-CutOff_UG_Round_One_compressed.pdf', label:'University of Delhi UG 2026 Round 1 minimum scores' } },
    { anchor: 'rank-cat', shortcut: 'CAT / MBA', title: 'CAT College Predictor', summary: 'Use officially published MBA admission policies, percentile thresholds and the selection criteria of each institution. A shortlist also depends on profile and sectional requirements; a CAT percentile is not a guaranteed IIM call.',
      pages:[{ href:'/cat-minimum-percentile-criteria', label:'Official IIM minimum CAT criteria' }, {href:'/iim-guwahati-profile-score',label:'IIM Guwahati published Stage 2 educational score'},{ href:'/mba-admission-policies', label:'Official MBA admission policy guide' }, { href:'/ipmat-historical-thresholds', label:'IPMAT separate historical Indore and Rohtak thresholds' }, { href:'/xat-xlri-historical-thresholds', label:'XLRI XAT 2024 and 2025 historical percentile thresholds' }, { href:'/gujarat-mba-historical-closure', label:'Gujarat ACPC MBA 2025–26 government-seat closure' },{ href:'/tamil-nadu-mba-historical-ranks', label:'Separate TANCET MBA historical ranks' }, { href:'/maharashtra-mba-cap-historical-cutoffs',label:'Separate Maharashtra CAP Round II state merit evidence' }, { href:'/mp-mba-2025-historical-ranks',label:'Separate Madhya Pradesh MBA 2025 Round II rank evidence' }] },
    { anchor: 'rank-clat', shortcut: 'CLAT / Law', title: 'CLAT College Predictor', summary: 'Compare CLAT UG AIR with exact NLU category, reservation and round from the consortium’s published allotment list. This is historical allocation evidence, not a marks-to-rank model or future offer.',
      pages:[{ href:'/clat-historical-ranks', label:'CLAT UG official historical ranks' },{ href:'/clat-pg-historical-ranks', label:'CLAT PG LL.M. official historical ranks' },{ href:'/law-admission-policies', label:'Official law admission policy guide' }, { href:'/kerala-llb-historical-ranks', label:'Kerala LL.B. separate official last-rank tables' }, { href:'/maharashtra-law-glc-historical-cutoffs', label:'Separate Maharashtra Law CAP GLC Mumbai historical cutoffs' }], official:{ href:'https://clat2026.consortiumofnlus.ac.in/clat-2026/first-list.html', label:'CLAT 2026 Round 1 official allotment list' } },
    { anchor: 'rank-iit-jam', shortcut: 'IIT JAM', title: 'IIT JAM admission rank evidence', summary: 'Match the exact JAM paper AIR, programme code, seat category and literal allocation round. IIT admission records and CCMN counselling are separate sources.', pages: [{ href:'/iit-jam-historical-ranks', label:'IIT JAM 2026 official opening and closing ranks' }, { href:'/ccmn-jam-historical-results', label:'Separate CCMN JAM historical closing marks and ranks' }] },
] as const;

const jumpLink = 'inline-flex min-h-11 items-center rounded-xl border border-line bg-card px-3 text-sm font-bold text-navy-700 hover:border-navy-300 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-600';
const jumpTarget = 'scroll-mt-3 focus-visible:outline-2 focus-visible:outline-navy-600';

export default function RankEvidencePage() {
    return <>
        <PageHeader eyebrow="Source-first admission tools" title="Rank and cutoff evidence"
            description="See what official data can support, how the JEE Advanced planning interval was tested, and where exact historical counselling evidence is available."
            breadcrumbs={[{label:'Home',href:'/'},{label:'Predictors',href:'/predictors'},{label:'Rank evidence'}]} />
        <div className="shell space-y-6 py-6">
            <nav aria-label="Jump to rank evidence by exam" className="rounded-2xl border border-line bg-card p-4">
                <p className="font-extrabold text-ink">Jump to your exam or source</p>
                <div className="mt-3 flex flex-wrap gap-2">
                    <a href="#jee-rank-evidence-title" className={jumpLink}>JEE Advanced CRL</a>
                    {routes.map(route=><a key={route.anchor} href={'#'+route.anchor} className={jumpLink}>{route.shortcut}</a>)}
                    <a href="#other-rank-sources" className={jumpLink}>Other sources</a>
                    <Link href="/historical-admission-ranks" className={jumpLink}>All official guides →</Link>
                </div>
            </nav>
            <JeeAdvancedRankEstimator />
            <section aria-labelledby="other-rank-sources">
                <h2 id="other-rank-sources" tabIndex={-1} className={'text-xl font-extrabold text-ink '+jumpTarget}>More official rank and policy sources</h2>
                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
            <Link href="/jee-advanced-category-rank-evidence" className="inline-flex min-h-11 items-center font-bold text-navy-700 underline">Explore separate official JEE Advanced category-rank evidence →</Link>
            <Link href="/comedk-historical-cutoffs" className="inline-flex min-h-11 items-center font-bold text-navy-700 underline">Explore official COMEDK GM and KKR historical cutoffs →</Link>
            <Link href="/comedk-gm-historical-drift" className="inline-flex min-h-11 items-center font-bold text-navy-700 underline">Compare exact GM 2025–2026 historical rank changes →</Link>
            <Link href="/comedk-architecture-historical-ranks" className="inline-flex min-h-11 items-center font-bold text-navy-700 underline">Separate COMEDK architecture, design and planning rank lists →</Link>
            <Link href="/nata-qualification-evidence" className="inline-flex min-h-11 items-center font-bold text-navy-700 underline">Explore official NATA historical qualification and phase policy →</Link>
            <Link href="/nift-2023-historical-cmr" className="inline-flex min-h-11 items-center font-bold text-navy-700 underline">Explore official NIFT 2023 historical CMR archive →</Link>
            <Link href="/icar-ug-ap-2025-historical-cutoffs" className="inline-flex min-h-11 items-center font-bold text-navy-700 underline">Explore ICAR UG 2025 Andhra Pradesh domicile First Round source cutoffs →</Link>
                </div>
            </section>
            <section aria-labelledby="other-rank-evidence">
                <h2 id="other-rank-evidence" className="text-xl font-extrabold text-ink">Find evidence for your exam</h2>
                <p className="mt-2 text-sm text-ink-soft">These are pathways to historical admission records or official criteria, not interchangeable trained marks-to-rank models.</p>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {routes.map(route=><li key={route.title} className="flex flex-col rounded-2xl border border-line bg-card p-4">
                        <h3 id={route.anchor} tabIndex={-1} className={'font-extrabold text-ink '+jumpTarget}>{route.title}</h3>
                        <p className="mt-2 text-sm leading-relaxed text-ink-soft">{route.summary}</p>
                        <ul className="mt-3">
                            {route.pages.map(page=><li key={page.href}><Link href={page.href} className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">{page.label} →</Link></li>)}
                            {'official' in route && <li><a href={route.official.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">{route.official.label} ↗</a></li>}
                        </ul>
                    </li>)}
                </ul>
            </section>
            <Link href="/historical-admission-ranks" className="inline-flex min-h-11 items-center rounded-xl bg-navy-700 px-4 text-sm font-bold text-white">Explore all official historical admission guides →</Link>
        </div>
    </>;
}
