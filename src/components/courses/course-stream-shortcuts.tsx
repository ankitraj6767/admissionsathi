'use client';
import { useSearchParams } from 'next/navigation';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { directoryHref } from '@/lib/directory-query';
import { normalizeCourseSearchParams, type CourseSearchParams } from '@/lib/course-directory-query';

export function CourseStreamShortcuts({ categories, initialParams }: { categories: { label:string; value:string }[]; initialParams:CourseSearchParams }) {
    const live=useSearchParams();
    const params=normalizeCourseSearchParams(live??initialParams);
    if(!categories.length)return null;
    return <nav aria-label="Browse courses by stream" className="mb-4 rounded-xl border border-line bg-white p-3">
        <h2 className="text-sm font-extrabold text-navy-900">Explore a stream</h2>
        <ul className="mt-2 flex min-w-0 flex-wrap gap-2">
            {categories.map(category=>{
                const selected=params.category===category.value;
                return <li key={category.value}><Link href={directoryHref('/courses',{...params},{category:selected?undefined:category.value})}
                    aria-label={selected?'Remove stream: '+category.label:undefined}
                    className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-bold focus-visible:outline-2 focus-visible:outline-navy-500 ${selected?'border-navy bg-navy text-white':'border-line bg-white text-navy-700 hover:bg-navy-50'}`}>
                    {category.label}{selected&&<span aria-hidden>×</span>}
                </Link></li>;
            })}
        </ul>
    </nav>;
}
