import { SectionCard } from '@/components/shared/content-blocks';
import { SafeLink } from '@/components/shared/safe-link';
import { matchPharmacyProgrammeReference } from '@/lib/pharmacy-ranked-programme-reference';

type College=Parameters<typeof matchPharmacyProgrammeReference>[0];
const linkClass='inline-flex min-h-11 max-w-full items-center break-words text-xs font-bold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700';
export function PharmacyRankedProgrammeReference({college,activeProgrammeCount,view}:{college:College;activeProgrammeCount:number|null;view:'courses'|'admissions'}){
    const match=matchPharmacyProgrammeReference(college,activeProgrammeCount);
    if(!match)return null;
    return <SectionCard title="Official pharmacy programme references" icon="BookOpenCheck">
        <div className="space-y-3">
            <p className="text-sm leading-relaxed text-ink-soft">Reviewed 28 December 2026 (India). These {match.programmes.length} institution-issued programme references are separate from published catalogue programme records. They do not establish a live college-course relationship, current admission availability, eligibility, fees or seats. A source with no stated cycle or duration remains unspecified.</p>
            <div className="grid min-w-0 gap-3 sm:grid-cols-2">{match.programmes.map(p=><article key={p.title} className="min-w-0 rounded-xl border border-line bg-white p-3">
                <h3 className="break-words font-extrabold text-ink">{p.title}</h3>
                <p className="mt-1 text-sm text-ink-soft">{p.level} · {p.duration??'Duration not verified'}</p>
                <p className="mt-2 text-xs font-semibold text-navy-700">{p.cycle??'Undated academic reference — verify current cycle'}</p>
                {view==='admissions'&&<p className="mt-2 text-sm leading-relaxed text-ink-soft">{p.route??'Exact admission route not verified; check the institution.'}</p>}
                <div className="mt-1 flex flex-wrap gap-x-3">{p.sources.flatMap(s=>s.pages.length?s.pages.map(page=><SafeLink key={s.url+'#'+page} href={s.url+'#page='+page} className={linkClass}>{s.label} · PDF page {page} ↗</SafeLink>):[<SafeLink key={s.url} href={s.url} className={linkClass}>{s.label} ↗</SafeLink>])}</div>
            </article>)}</div>
        </div>
    </SectionCard>;
}
