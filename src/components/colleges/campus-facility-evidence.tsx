import type { CampusFacilityEvidence } from '@/lib/campus-facility-evidence';
import { Badge } from '@/components/ui/primitives';

const categories: Record<string, string> = {
    library: 'Library', residence: 'Housing information', sports: 'Sports & recreation',
    health: 'Health support', accessibility: 'Accessibility support', support: 'Student support',
    learning: 'Learning facilities',
};

export function CampusFacilityEvidenceList({ evidence }: { evidence: CampusFacilityEvidence }) {
    return (
        <div className="space-y-3">
            <div className="rounded-xl border border-line bg-muted/30 p-3 text-[13px] leading-relaxed text-ink-soft">
                <p className="font-semibold text-ink">Information from official institutional pages</p>
                {'campusScope' in evidence && <p className="mt-1 font-medium">Campus scope: {evidence.campusScope}</p>}
                <p className="mt-1">Facilities and support are described as published by the institution. Current service access, eligibility, accommodation allotment and charges are not verified. Unlisted facilities remain unknown.</p>
            </div>
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {evidence.items.map((item) => (
                    <li key={item.kind + ':' + item.title} className="flex min-w-0 flex-col rounded-xl border border-line bg-card p-4">
                        <div><Badge tone="neutral" size="sm">{categories[item.kind] ?? 'Campus information'}</Badge></div>
                        <h3 className="mt-2 text-sm font-semibold text-ink">{item.title}</h3>
                        <p className="mt-1.5 flex-1 break-words text-[13px] leading-relaxed text-ink-soft">{item.detail}</p>
                        <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-10 w-fit items-center rounded text-[12px] font-semibold text-navy-700 underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700">Official source<span className="sr-only"> for {item.title} (opens in a new tab)</span></a>
                        <p className="mt-1 text-[11px] text-ink-soft">Reviewed {item.reviewedOn} (India)</p>
                    </li>
                ))}
            </ul>
        </div>
    );
}
