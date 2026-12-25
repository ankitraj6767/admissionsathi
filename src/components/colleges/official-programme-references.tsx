import { SectionCard } from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import { SafeLink } from '@/components/shared/safe-link';
import type { ProgrammeReference } from '@/lib/programme-reference-fallback';

export function OfficialProgrammeReferences({ programmes }: { programmes: readonly ProgrammeReference[] }) {
    if (!programmes.length) return null;
    return (
        <SectionCard
            title="Official programme references"
            icon="BookOpen"
            description={programmes.length + ' source-reviewed programme references. These are not yet published catalogue programme records, and may not represent the complete institution offering.'}
        >
            <div className="mb-3 rounded-xl border border-navy-100 bg-navy-50/60 p-3 text-xs leading-relaxed text-ink">
                <strong>Source reference only.</strong> Programme names, level and published duration are linked to official sources. No claim about open admission, available seats, current fees or eligibility is made; check the relevant admission cycle directly.
            </div>
            <ul className="grid gap-3 sm:grid-cols-2">
                {programmes.map(programme => (
                    <li key={programme.programmeName} className="min-w-0 rounded-2xl border border-line bg-white p-4">
                        <Badge tone="neutral">{programme.level}</Badge>
                        <h3 className="mt-2 break-words text-base font-extrabold text-navy-900">{programme.programmeName}</h3>
                        <p className="mt-1 text-sm text-ink-soft">Published duration: {programme.durationLabel}</p>
                        <p className="mt-1 text-xs text-ink-soft">Source reviewed {programme.retrievedOn}</p>
                        {programme.sourceScope ? <p className="mt-1 text-xs font-semibold text-ink-soft">Source scope: {programme.sourceScope}</p> : null}
                        {programme.evidenceNote ? <p className="mt-1 text-xs leading-relaxed text-ink-soft">{programme.evidenceNote}</p> : null}
                        <div className="mt-3 flex flex-wrap gap-2">
                            <SafeLink href={programme.programmeSourceUrl} className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold text-navy-700">Programme source</SafeLink>
                            <SafeLink href={programme.admissionsUrl} className="min-h-11 rounded-xl bg-navy px-3 text-sm font-semibold text-white">Official admissions source</SafeLink>
                            {programme.additionalSourceUrl ? <SafeLink href={programme.additionalSourceUrl} className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold text-navy-700">Duration framework source</SafeLink> : null}
                        </div>
                    </li>
                ))}
            </ul>
        </SectionCard>
    );
}
