import { IntentLink as Link } from '@/components/ui/intent-link';
import { EmptyState } from '@/components/ui/primitives';
import { directoryHref } from '@/lib/directory-query';
import { EXAM_FILTER_LABELS, type ExamSearchParams } from '@/lib/exam-directory-query';

const action='inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-500';
export function ExamSortNotice({sort}:{sort?:string}) {
    return sort==='upcoming'?<p id="exam-sort-note" className="mb-3 rounded-xl bg-muted/40 p-3 text-xs leading-relaxed text-ink-soft">This order uses recorded base start dates. Missing dates can appear first, and reviewed cycle-specific schedules shown on cards may differ from the stored sort key. It is not a list of live upcoming examinations.</p>:null;
}
export function ExamDirectoryRecovery({ basePath,params,result,unavailable,unresolved }:{
    basePath:string;params:ExamSearchParams;result:{items:readonly unknown[];total:number;page:number;totalPages:number};
    unavailable:boolean;unresolved:readonly string[];
}) {
    const href=(updates:Record<string,string|undefined>)=>directoryHref(basePath,{...params},updates);
    if(unavailable)return <div role="alert" className="mb-3 rounded-xl border border-orange-200 bg-orange-50 p-4 text-sm text-ink">
        <p className="font-bold">Exam catalogue could not be fully searched.</p>
        <p className="mt-1">This does not mean that the exam is unavailable. Try again or consult the official issuer.</p>
        <a href={href({page:params.page})} className="mt-2 inline-flex min-h-11 items-center font-bold text-navy-700 underline">Retry this search</a>
    </div>;
    if(unresolved.length)return <EmptyState icon="FileText" title="Some exam filter selections are unavailable"
        description={`We could not resolve: ${unresolved.map(key=>EXAM_FILTER_LABELS[key]??'Filter').join(', ')}. Invalid selections were not silently ignored.`}
        action={<Link href={href(Object.fromEntries(unresolved.map(key=>[key,undefined])))} className={action}>Remove unavailable filters</Link>}/>;
    if(result.total>0&&result.page>result.totalPages)return <EmptyState icon="FileText" title="This results page is no longer available"
        description="Matching exams exist on earlier pages. Your keyword, category and cycle filters are unchanged."
        action={<div className="flex flex-wrap justify-center gap-2">
            <Link href={href({page:undefined})} className={action}>First page</Link>
            {result.totalPages>1&&<Link href={href({page:String(result.totalPages)})} className={action}>Last available page</Link>}
        </div>}/>;
    if(result.items.length)return null;
    const hasFacet=Object.keys(EXAM_FILTER_LABELS).some(key=>Boolean(params[key as keyof ExamSearchParams]));
    return <EmptyState icon="FileText" title="No exams match these filters"
        description="Try another recorded cycle, keyword or category. No matching published record is not evidence that the exam or an official notice does not exist."
        action={<div className="flex flex-wrap justify-center gap-2">
            {hasFacet&&<Link href={href(Object.fromEntries(Object.keys(EXAM_FILTER_LABELS).map(key=>[key,undefined])))} className={action}>Clear filters, keep keyword</Link>}
            {params.q&&<Link href={href({q:undefined})} className={action}>Remove keyword</Link>}
            <Link href={basePath} className={action}>Reset this directory</Link>
            <Link href="/admission-calendar" className={action}>Official date calendar</Link>
            <Link href="/official-exam-resources" className={action}>Official preparation sources</Link>
        </div>}/>;
}
