import { SectionCard } from '@/components/shared/content-blocks';
import { matDecember2026 } from '@/config/exam-calendar-2027';

export function MatDecember2026Schedule() {
    return (
        <SectionCard title={`${matDecember2026.title}: AIMA schedule`} icon="CalendarDays">
            <p className="text-sm text-ink-soft">
                This is the December 2026 sitting, not a 2027 exam. AIMA lists registration deadlines by date only.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {matDecember2026.modes.map((mode) => (
                    <div key={mode.code} className="rounded-[10px] border border-line bg-muted/50 p-3">
                        <h3 className="text-sm font-bold text-ink">{mode.label}</h3>
                        <dl className="mt-2 space-y-2 text-sm">
                            <div>
                                <dt className="font-semibold text-ink">Last day to register</dt>
                                <dd className="text-ink-soft"><time dateTime={mode.registration.iso}>{mode.registration.label}</time></dd>
                            </div>
                            <div>
                                <dt className="font-semibold text-ink">Admit card available</dt>
                                <dd className="text-ink-soft"><time dateTime={mode.admit.iso}>{mode.admit.label}</time></dd>
                            </div>
                            <div>
                                <dt className="font-semibold text-ink">Test date</dt>
                                <dd className="text-ink-soft"><time dateTime={mode.test.iso}>{mode.test.label}</time></dd>
                            </div>
                        </dl>
                    </div>
                ))}
            </div>
            <p className="mt-3 text-sm text-ink-soft">
                <strong className="text-ink">December 2026 scores:</strong> {matDecember2026.scores}.
            </p>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold">
                <a href={matDecember2026.notice} className="text-navy-600 underline">Read AIMA’s December schedule</a>
                <a href={matDecember2026.portal} className="text-navy-600 underline">Official MAT portal</a>
            </div>
        </SectionCard>
    );
}
