import { SectionCard } from '@/components/shared/content-blocks';
import { matchUgcRegistryProgrammeCandidate, UGC_REVIEWED_PROGRAMME_SECTION } from '@/lib/ugc-institution-programme-candidates';

type Row = Parameters<typeof matchUgcRegistryProgrammeCandidate>[0];
const sourceLink = 'inline-flex min-h-11 items-center break-words font-semibold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600';

export function UgcRegistryProgrammeCandidates({row,retrievedOn}:{row:Row;retrievedOn:unknown}) {
    const candidate = matchUgcRegistryProgrammeCandidate(row,retrievedOn);
    if (!candidate) return null;
    return <SectionCard id={UGC_REVIEWED_PROGRAMME_SECTION} title="Reviewed university programme references" icon="BookOpen">
        <div className="min-w-0 space-y-3">
            <div className="rounded-xl border border-navy-100 bg-muted/30 p-3 text-sm leading-relaxed">
                <p className="text-xs font-bold uppercase tracking-wide text-navy-700">Independent issuer evidence · reviewed 2026-12-28</p>
                <p className="mt-2 font-semibold text-ink">{candidate.programmes.length} selected programme references from official university sources, not a complete course catalogue or a published Admissionsathi college profile.</p>
                <p className="mt-2 text-ink-soft">Notices for intakes beginning in 2025 or 2026 describe earlier admission cycles; 2027 intake references are issuer-announced, not confirmation of current application availability. No live course links, admission guarantee, programme approval, fees, seat counts or placements established by this review.</p>
                <p className="mt-2 text-ink">{candidate.locationNote}</p>
                <div className="mt-1 flex flex-wrap gap-x-4">
                    <a className={sourceLink} href={candidate.officialWebsite} target="_blank" rel="noopener noreferrer">Reviewed official university website<span className="sr-only"> (opens in a new tab)</span></a>
                    <a className={sourceLink} href={candidate.locationSource} target="_blank" rel="noopener noreferrer">Official location evidence<span className="sr-only"> (opens in a new tab)</span></a>
                </div>
            </div>
            {candidate.programmes.map(programme => <details key={programme.title} className="min-w-0 rounded-xl border border-line bg-white px-3 py-1">
                <summary className="min-h-11 cursor-pointer break-words py-3 font-bold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">{programme.title}</summary>
                <div className="space-y-3 border-t border-line py-3 text-sm leading-relaxed text-ink-soft">
                    <dl className="grid gap-2 sm:grid-cols-2">
                        <div><dt className="font-semibold text-ink">Published intake reference</dt><dd>{programme.academicCycle.replace('-','–')}</dd></div>
                        <div><dt className="font-semibold text-ink">Explicit duration</dt><dd>{programme.durationLabel ?? 'Not established in reviewed sources'}</dd></div>
                    </dl>
                    <div><h3 className="font-semibold text-ink">Reviewed scope</h3><p>{programme.scope}</p></div>
                    <div><h3 className="font-semibold text-ink">Source-reported admission route</h3><p>{programme.admissionRouteNote ?? 'Not established in reviewed sources'}</p></div>
                    <div><h3 className="font-semibold text-ink">Official evidence</h3>
                        <ul className="mt-1 flex flex-wrap gap-x-4">
                            {[programme.sourceUrl,...(programme.additionalSources ?? [])].map((source,index)=><li key={source} className="min-w-0"><a className={sourceLink} href={source} target="_blank" rel="noopener noreferrer">{index===0?'Programme source':'Supporting source '+index}<span className="sr-only"> (opens in a new tab)</span></a></li>)}
                        </ul>
                    </div>
                </div>
            </details>)}
        </div>
    </SectionCard>;
}
