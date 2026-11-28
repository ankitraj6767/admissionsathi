import { SectionCard } from '@/components/shared/content-blocks';
import { cat2027 } from '@/config/cat-2027';

export function Cat2027Schedule() {
    return (
        <SectionCard title="CAT 2027 schedule" icon="CalendarDays">
            <p className="text-sm font-semibold text-ink">{cat2027.notice}</p>
            <p className="mt-2 text-sm text-ink-soft">
                Registration, admit card, exam and result dates are not confirmed for this test cycle.
                The CAT scheduled for 29 November 2026 is CAT 2026, even though it is used for IIM Indore’s PGP 2027–29 admissions.
            </p>
            <div className="mt-3 flex flex-wrap gap-3 text-sm">
                <a href={cat2027.portal} className="link-more" target="_blank" rel="noopener noreferrer">Official CAT portal ↗</a>
                <a href={cat2027.priorCycleSource} className="link-more" target="_blank" rel="noopener noreferrer">IIM Indore CAT 2026 admission notice ↗</a>
            </div>
        </SectionCard>
    );
}
