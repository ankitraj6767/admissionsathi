import { IntentLink as Link } from '@/components/ui/intent-link';
import { EmptyState } from '@/components/ui/primitives';
import { directoryHref } from '@/lib/directory-query';
import { COURSE_FILTER_LABELS, type CourseSearchParams } from '@/lib/course-directory-query';

const action = 'inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-500';
export function CourseSortNotice({ sort }: { sort?: string }) {
    return sort === 'colleges' ? <p id="course-sort-note" className="mb-3 rounded-xl bg-muted/40 p-3 text-xs text-ink-soft">This sort uses stored catalogue college counts; these may not reflect current linked programme availability.</p>
        : sort === 'fee-low' || sort === 'fee-high' ? <p id="course-sort-note" className="mb-3 rounded-xl bg-muted/40 p-3 text-xs text-ink-soft">Sort uses raw recorded fee floors; missing values and different currencies may appear together and are not comparable. Apply an INR fee filter to compare recorded INR amounts.</p> : null;
}

export function CourseDirectoryRecovery({ basePath, params, result, unavailable, unresolved }: {
    basePath: string; params: CourseSearchParams;
    result: { items: readonly unknown[]; total: number; page: number; totalPages: number };
    unavailable: boolean; unresolved: readonly string[];
}) {
    const href=(updates:Record<string,string|undefined>)=>directoryHref(basePath,{...params},updates);
    if(unavailable)return <div role="alert" className="mb-3 rounded-xl border border-orange-200 bg-orange-50 p-4 text-sm text-ink">
        <p className="font-bold">Course catalogue could not be fully searched.</p>
        <p className="mt-1">This is not evidence that no courses match. Retry shortly or explore a broader directory.</p>
        <a href={href({page:params.page})} className="mt-2 inline-flex min-h-11 items-center font-bold text-navy-700 underline">Retry this search</a>
    </div>;
    if(unresolved.length)return <EmptyState icon="GraduationCap" title="Some course filter selections are unavailable"
        description={`We could not resolve: ${unresolved.map(key=>COURSE_FILTER_LABELS[key]??'Filter').join(', ')}. These selections were not silently ignored.`}
        action={<Link href={href(Object.fromEntries(unresolved.map(key=>[key,undefined])))} className={action}>Remove unavailable filters</Link>}/>;
    if(result.total>0&&result.page>result.totalPages)return <EmptyState icon="GraduationCap" title="This results page is no longer available"
        description="Matching courses exist on earlier pages. Keep your keyword, level and filters."
        action={<div className="flex flex-wrap justify-center gap-2">
            <Link href={href({page:undefined})} className={action}>First page</Link>
            {result.totalPages>1&&<Link href={href({page:String(result.totalPages)})} className={action}>Last available page</Link>}
        </div>}/>;
    if(result.items.length)return null;
    const hasFacet=Object.keys(COURSE_FILTER_LABELS).some(key=>Boolean(params[key as keyof CourseSearchParams]));
    return <EmptyState icon="GraduationCap" title="No courses match these filters"
        description="Widen your criteria or check the institution’s programme catalogue. An INR fee or duration filter excludes missing recorded values; no match does not mean that a programme is unavailable."
        action={<div className="flex flex-wrap justify-center gap-2">
            {hasFacet&&<Link href={href(Object.fromEntries(Object.keys(COURSE_FILTER_LABELS).map(key=>[key,undefined])))} className={action}>Clear filters, keep keyword</Link>}
            {params.q&&<Link href={href({q:undefined})} className={action}>Remove keyword</Link>}
            <Link href={basePath} className={action}>Reset this directory</Link>
            <Link href="/career-explorer" className={action}>Explore career pathways</Link>
        </div>}/>;
}
