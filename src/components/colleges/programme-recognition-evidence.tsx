import { SectionCard } from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import { SafeLink } from '@/components/shared/safe-link';
import {
    programmeRecognitionReviewedOn, recognitionEvidenceLabel, REGULATOR_NAMES,
    type ProgrammeRecognitionRow,
} from '@/lib/programme-recognition-evidence';

export function ProgrammeRecognitionEvidence({ rows }: { rows: readonly ProgrammeRecognitionRow[] }) {
    if (!rows.length) return null;
    return (
        <SectionCard
            title="Programme recognition and approval evidence"
            icon="ShieldCheck"
            description="Official regulator records for the exact matched programme, not a college-wide accreditation badge or a current admission guarantee."
        >
            <div className="grid gap-3 lg:grid-cols-2">
                {rows.map(row => (
                    <article key={row.sourceId + row.programmeName} className="min-w-0 rounded-2xl border border-line bg-muted/35 p-4">
                        <div className="flex flex-wrap items-center gap-2">
                            <Badge tone="neutral">{row.regulator}</Badge>
                            <Badge tone={row.evidenceKind === 'verification-only' ? 'amber' : 'navy'}>{recognitionEvidenceLabel(row)}</Badge>
                        </div>
                        <h3 className="mt-3 break-words text-base font-extrabold text-navy-900">{row.programmeName}</h3>
                        <p className="mt-2 text-sm leading-relaxed text-ink">{row.summary}</p>
                        <p className="mt-2 text-xs font-medium leading-relaxed text-ink-soft">{row.limitation}</p>
                        <dl className="mt-3 space-y-2 border-t border-line pt-3 text-xs">
                            <div><dt className="font-bold text-navy-800">Regulator</dt><dd className="text-ink-soft">{REGULATOR_NAMES[row.regulator]}</dd></div>
                            {row.academicYear ? <div><dt className="font-bold text-navy-800">Listed academic year</dt><dd>{row.academicYear}</dd></div> : null}
                            {row.sourceAsOf ? <div><dt className="font-bold text-navy-800">Source snapshot date</dt><dd>{row.sourceAsOf}</dd></div> : null}
                            {row.regulatorReferences.length ? <div><dt className="font-bold text-navy-800">Regulator reference</dt><dd className="break-words text-ink-soft">{row.regulatorReferences.join(' · ')}</dd></div> : null}
                            <div><dt className="font-bold text-navy-800">Find the source record</dt><dd className="break-words text-ink-soft">{row.sourceLocator}</dd></div>
                        </dl>
                        <div className="mt-3 flex flex-wrap gap-2">
                            <SafeLink href={row.sourceUrl} className="min-h-11 rounded-xl bg-navy px-3 text-sm font-semibold text-white">Open {row.regulator} source</SafeLink>
                            {row.relatedOfficialUrls.map((url,index) => <SafeLink key={url} href={url} className="min-h-11 rounded-xl border border-line px-3 text-xs font-semibold text-navy-700">Official guidance {index + 1}</SafeLink>)}
                        </div>
                    </article>
                ))}
            </div>
            <p className="mt-3 text-xs leading-relaxed text-ink-soft">
                Reviewed {programmeRecognitionReviewedOn}. These records are programme-specific snapshots or source-check guidance; they do not confirm admission availability, seats, individual eligibility, or approval in a different year. Verify the current regulator decision and affiliation before paying fees.
            </p>
        </SectionCard>
    );
}
