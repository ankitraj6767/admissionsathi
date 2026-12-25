import { Suspense } from 'react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { FilterPanel, type FilterGroup } from '@/components/shared/filter-panel';
import { SortSelect } from '@/components/shared/sort-select';
import { Pagination } from '@/components/shared/pagination';
import { EmptyState } from '@/components/ui/primitives';
import { ScholarshipCard } from './scholarship-card';
import { SCHOLARSHIP_BENEFITS, SCHOLARSHIP_DEADLINES, SCHOLARSHIP_PROVIDERS, SCHOLARSHIP_SORTS, type ScholarshipSearchParams } from '@/lib/scholarship-directory-query';
import { COURSE_LEVELS, RESERVATION_CATEGORIES } from '@/config/constants';
import { directoryHref } from '@/lib/directory-query';
import type { ScholarshipSearchResult } from '@/services/finance.service';

export function ScholarshipDirectory({result,params,basePath,states,courseScoped=false}:{
    result:ScholarshipSearchResult|null;
    params:ScholarshipSearchParams;
    basePath:string;
    states:{name:string;slug:string}[]|null;
    courseScoped?:boolean;
}) {
    const groups:FilterGroup[] = [
        {key:'provider',label:'Provider type',type:'radio',options:SCHOLARSHIP_PROVIDERS.map(v=>({label:v,value:v}))},
        {key:'level',label:'Listed study level',type:'radio',options:COURSE_LEVELS.map(v=>({label:v,value:v}))},
        {key:'category',label:'Listed reservation category',type:'radio',options:RESERVATION_CATEGORIES.map(v=>({label:v,value:v}))},
        {key:'benefit',label:'Listed benefit type',type:'checkbox',options:SCHOLARSHIP_BENEFITS.map(v=>({label:v,value:v}))},
        {key:'state',label:'State explicitly listed',type:'select',options:(states??[]).map(v=>({label:v.name,value:v.slug}))},
        {key:'deadline',label:'Catalogue student deadline',type:'radio',options:[...SCHOLARSHIP_DEADLINES]},
    ];
    const outOfRange = result && result.page > result.totalPages;
    const filtered = Object.entries(params).some(([k,v])=>!['sort','page'].includes(k)&&v);
    const actionClass = 'inline-flex min-h-11 items-center rounded-xl bg-navy px-4 text-sm font-bold text-white';
    const firstPage = directoryHref(basePath, {...params});
    return <div className="grid min-w-0 gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="min-w-0 space-y-3">
            <Suspense><FilterPanel groups={groups} basePath={basePath} contextFilters={[
                ...(!courseScoped ? [{key:'course',label:'Course'}] : []),
                {key:'deadlineFrom',label:'Deadline from'}, {key:'deadlineTo',label:'Deadline through'},
            ]} /></Suspense>
            {!states ? <p className="text-xs text-ink-soft">State options could not be loaded.</p> : null}
            <details className="rounded-panel border border-line bg-white p-3" open={Boolean(params.deadlineFrom||params.deadlineTo)}>
                <summary className="cursor-pointer text-sm font-bold text-ink">Specific deadline dates</summary>
                <form method="get" action={basePath} className="mt-3 space-y-3">
                    {Object.entries(params).filter(([key,value])=>value&&!['page','deadlineFrom','deadlineTo'].includes(key)).map(([key,value])=><input type="hidden" key={key} name={key} value={value} />)}
                    <label className="block text-xs font-bold text-ink">Deadline from<input type="date" name="deadlineFrom" defaultValue={params.deadlineFrom} className="mt-1 min-h-11 w-full min-w-0 rounded-xl border border-line p-2 text-sm" /></label>
                    <label className="block text-xs font-bold text-ink">Deadline through<input type="date" name="deadlineTo" defaultValue={params.deadlineTo} className="mt-1 min-h-11 w-full min-w-0 rounded-xl border border-line p-2 text-sm" /></label>
                    <p className="text-xs leading-relaxed text-ink-soft">Inclusive calendar dates in India, not academic-year labels or live application availability.</p>
                    <button type="submit" className={actionClass}>Apply date range</button>
                </form>
            </details>
            <p className="text-xs leading-relaxed text-ink-soft">Filters match explicit catalogue fields. A missing level, state or category does not establish eligibility. <Link href="/scholarship-finder" className="font-semibold underline">Browse source-only and regional references by programme and cycle.</Link></p>
        </aside>
        <section aria-labelledby="scholarship-results-heading" className="min-w-0 space-y-4">
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-panel border border-line bg-white p-3 sm:p-4">
                <div><h2 id="scholarship-results-heading" className="font-bold text-ink">Scholarship catalogue</h2><p role="status" className="mt-1 text-sm text-ink-soft">{result ? `${result.total.toLocaleString('en-IN')} listed scholarship${result.total===1?'':'s'}` : 'Results unavailable'}</p></div>
                <Suspense><SortSelect options={SCHOLARSHIP_SORTS} basePath={basePath} defaultValue="default" /></Suspense>
            </div>
            {params.sort==='deadline'||params.sort==='amount' ? <p className="text-xs leading-relaxed text-ink-soft">Sort uses recorded catalogue fields, not a live award or application ranking. Missing and historical dates can appear first; source-only references may not have comparable values.</p> : null}
            {!result ? <EmptyState icon="Award" title="Scholarships could not be loaded" description="The current published catalogue is temporarily unavailable. Use the official source finder while we reconnect." action={<Link href={firstPage} className={actionClass}>Return to results</Link>} />
                : result.unresolved.length ? <EmptyState icon="Award" title="Some filters could not be resolved" description="An invalid date, course, state or filter cannot establish eligibility. Remove or correct the selection." action={<Link href={basePath} className={actionClass}>Reset filters</Link>} />
                : outOfRange ? <EmptyState icon="Award" title="This result page is no longer available" description="Return to the first page while keeping your selected filters." action={<Link href={firstPage} className={actionClass}>First page</Link>} />
                : !result.items.length ? <EmptyState icon="Award" title={filtered?'No scholarships match these filters':'No scholarships listed in this catalogue yet'} description="This does not mean no funding is available. Browse official programme references or change the matching criteria." action={<Link href={filtered?basePath:'/scholarship-finder'} className={actionClass}>{filtered?'Reset filters':'Explore official sources'}</Link>} />
                : <>
                    <ul className="grid gap-3 sm:grid-cols-2">{result.items.map(scholarship=><li key={String(scholarship._id)}><ScholarshipCard scholarship={scholarship} /></li>)}</ul>
                    <Pagination basePath={basePath} params={{...params}} page={result.page} totalPages={result.totalPages} total={result.total} pageSize={result.pageSize} />
                </>}
        </section>
    </div>;
}
