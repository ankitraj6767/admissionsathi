import { ArrowRight, CircleAlert, GitCompare, SearchX } from 'lucide-react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { IconTile } from '@/components/ui/primitives';
import type { SearchEntityType } from '@/config/constants';
import type { SearchHit, SearchResponse } from '@/services/search.service';
import {
    comparisonResultHref, SEARCH_SCOPES, scopedSearchExamples, searchDirectoryHref,
    searchResultFields, searchResultsHref, searchScopeInfo, visibleSearchGroups,
} from '@/lib/search-results-presentation';

const TOOLS = {
    match: { label: 'Find your college match', href: '/college-match', detail: 'Shortlist institutions using your preferences.', icon: 'Compass' },
    compare: { label: 'Compare colleges', href: '/compare-colleges', detail: 'Review recorded information side by side.', icon: 'GitCompare' },
    planner: { label: 'Admission planner', href: '/admission-planner', detail: 'Organise application steps and your dates.', icon: 'CalendarCheck' },
    calendar: { label: 'Admission calendar', href: '/admission-calendar', detail: 'Check source-linked exam and admission dates.', icon: 'CalendarDays' },
    career: { label: 'Career explorer', href: '/career-explorer', detail: 'Explore study and career pathways.', icon: 'Compass' },
    grants: { label: 'Scholarship finder', href: '/scholarship-finder', detail: 'Review eligibility and evidence-linked funding.', icon: 'Award' },
    loans: { label: 'Loan calculator', href: '/education-loans/calculator', detail: 'Estimate repayment for your budget.', icon: 'Calculator' },
    predictors: { label: 'Admission predictors', href: '/predictors', detail: 'Explore estimates and their limitations.', icon: 'Target' },
} as const;
type Tool = keyof typeof TOOLS;
function toolKeys(scope?: SearchEntityType): Tool[] {
    if (scope === 'college' || scope === 'city' || scope === 'state') return ['match', 'compare', 'planner'];
    if (scope === 'course') return ['career', 'match', 'planner'];
    if (scope === 'exam' || scope === 'predictor') return ['calendar', 'predictors', 'planner'];
    if (scope === 'scholarship') return ['grants', 'loans', 'planner'];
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
            {compareHref && !hit.promoted && <div className="border-t border-line px-3 sm:px-4">
                <Link href={compareHref} aria-label={`Compare ${hit.label}`}
                    className={`inline-flex min-h-11 items-center gap-2 rounded-lg text-xs font-bold text-navy-700 hover:underline ${focus}`}>
                    <GitCompare className="h-4 w-4 shrink-0" aria-hidden /> Compare this college
                </Link>
            </div>}
        </article>
    );
}

function DecisionTools({ scope }: { scope?: SearchEntityType }) {
    return (
        <aside aria-labelledby="search-next-step" className="min-w-0 rounded-panel border border-line bg-white p-4 shadow-card">
            <p className="text-xs font-bold uppercase tracking-wide text-navy-600">Next step</p>
            <h2 id="search-next-step" className="mt-1 text-lg font-extrabold text-navy-900">Turn research into a plan</h2>
            <p className="mt-1 text-xs leading-relaxed text-ink-soft">These tools are available regardless of the search result.</p>
            <ul className="mt-3 space-y-2">
                {toolKeys(scope).map((key) => {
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
    const unavailable = result?.unavailable === true;
    const withheld = result && result.total > count;
    const validInput = term.length >= 2;
    const summary = unavailable ? count ? `${count} available match${count === 1 ? '' : 'es'} (partial results)` : 'Search temporarily unavailable'
        : count ? `${count} suggested match${count === 1 ? '' : 'es'}` : withheld ? 'No usable result links' : 'No matches found';
    return (
        <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
            <div className="min-w-0 space-y-4">
                {!validInput ? (
                    <section className="rounded-panel border border-line bg-white p-5 shadow-card sm:p-6" aria-labelledby="search-start">
                        <h2 id="search-start" className="text-xl font-extrabold text-navy-900">{term ? 'Enter at least two characters' : 'Start your research'}</h2>
                        <p className="mt-2 text-sm leading-relaxed text-ink-soft">{term ? 'Try a full name, abbreviation or city. Choose a category to narrow the search.' : 'Search by college, course, exam, location or topic. You can narrow the search to any of the categories above.'}</p>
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
                                    <p className="mt-1 text-xs leading-relaxed text-ink-soft">These are suggested matches, not the total directory count. Metadata is recorded catalogue information, not independent verification.</p>
                                    {withheld && count > 0 && <p className="mt-1 text-xs text-ink-soft">Some result destinations are not usable in this view and are not included in the displayed count.</p>}
                                </div>
                                {scopeInfo && <Link href={searchDirectoryHref(scopeInfo.type, term)} className={actionClass}>Browse {scopeInfo.label} <ArrowRight className="h-4 w-4" aria-hidden /></Link>}
                            </div>
                        </section>
                        {unavailable && <div role="alert" className="flex min-w-0 items-start gap-3 rounded-panel border border-amber-200 bg-amber-50 p-4 text-amber-900">
                            <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
                            <div className="min-w-0 flex-1">
                                <p className="font-bold">The catalogue could not be fully searched.</p>
                                <p className="mt-1 text-sm">This is not evidence that a college, course or other record is missing. Retry shortly or browse a directory.</p>
                                <a href={searchResultsHref(term, scope)} className="mt-2 inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-bold underline">Retry this search</a>
                            </div>
                        </div>}
                        {count === 0 && !unavailable ? (
                            <section className="min-w-0 rounded-panel border border-line bg-white p-5 text-center shadow-card sm:p-7">
                                <SearchX className="mx-auto h-9 w-9 text-navy-500" aria-hidden />
                                <h2 className="mt-3 break-words text-lg font-extrabold text-navy-900 [overflow-wrap:anywhere]">{withheld ? 'Result destinations are not available' : `No ${scopeInfo?.label.toLowerCase() ?? 'results'} match “${term}”`}</h2>
                                <p className="mx-auto mt-2 max-w-lg text-sm text-ink-soft">{withheld ? 'Try another search or browse the directory for a published result.' : 'Try a shorter name, abbreviation, or a different category. A record may not be published yet.'}</p>
                                <div className="mt-4 flex flex-wrap justify-center gap-2">
                                    {scope && <Link href={searchResultsHref(term)} className={actionClass}>Search all categories</Link>}
                                    <Link href={scope ? searchDirectoryHref(scope, term) : '/colleges'} className={actionClass}>Browse directory</Link>
                                </div>
                                <div className="mt-4 text-left"><SearchExamples term={term} scope={scope} examples={examples} /></div>
                            </section>
                        ) : groups.map((group, index) => (
                            <section key={`${group.type}-${group.label}-${index}`} id={`search-results-group-${index}`} aria-labelledby={`search-results-heading-${index}`} className="min-w-0 scroll-mt-28 space-y-3">
                                <div className="flex min-w-0 flex-wrap items-end justify-between gap-2">
                                    <div className="min-w-0">
                                        <h2 id={`search-results-heading-${index}`} className="break-words text-lg font-extrabold text-navy-900">{group.label === 'Suggested' ? 'Editorial suggestions' : searchScopeInfo(group.type)?.label ?? group.label}</h2>
                                        <p className="mt-0.5 text-xs text-ink-soft">{group.hits.length} match{group.hits.length === 1 ? '' : 'es'}{group.label === 'Suggested' ? ' · editor-selected destinations, not a ranking' : ''}</p>
                                    </div>
                                    {group.label !== 'Suggested' && <Link href={searchDirectoryHref(group.type, term)} className={actionClass}>View directory <ArrowRight className="h-4 w-4" aria-hidden /></Link>}
                                </div>
                                <ul className="grid min-w-0 gap-3 sm:grid-cols-2">
                                    {group.hits.map((hit, hitIndex) => <li key={`${hit.type}-${hit.id}-${hitIndex}`} className="min-w-0"><ResultCard hit={hit} /></li>)}
                                </ul>
                            </section>
                        ))}
                        {count === 0 && unavailable && <div className="flex flex-wrap gap-2">
                            {baseDirectories.map((type) => <Link key={type} href={searchDirectoryHref(type, '')} className={actionClass}>Browse {searchScopeInfo(type)?.label}</Link>)}
                        </div>}
                    </>
                )}
            </div>
            <DecisionTools scope={scope} />
        </div>
    );
}
