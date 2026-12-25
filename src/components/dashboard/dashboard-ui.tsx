import { IntentLink as Link } from '@/components/ui/intent-link';
import { IconTile } from '@/components/ui/primitives';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';

type DashboardAction = { label: string; href: string };

export function DashboardEmpty({ icon, title, description, actions }: {
    icon: string;
    title: string;
    description: string;
    actions: readonly DashboardAction[];
}) {
    return (
        <div className="flex min-w-0 flex-col items-center gap-3 rounded-2xl border border-dashed border-navy-200 bg-navy-50/40 p-4 text-center sm:flex-row sm:items-start sm:text-left">
            <IconTile icon={icon} tone="navy" size="lg" />
            <div className="min-w-0">
                <h3 className="break-words text-base font-extrabold text-navy-900">{title}</h3>
                <p className="mt-1 max-w-xl break-words text-sm leading-relaxed text-ink-soft">{description}</p>
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                    {actions.map((action, index) => <Link key={action.href} href={action.href} className={cn('inline-flex min-h-11 items-center rounded-xl px-3 py-2 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-navy-500', index === 0 ? 'bg-navy text-white hover:bg-navy-800' : 'border border-line bg-white text-navy-700 hover:bg-navy-50')}>{action.label}</Link>)}
                </div>
            </div>
        </div>
    );
}

export function DashboardIntro({ title, description, actions = [] }: {
    title: string;
    description: string;
    actions?: readonly DashboardAction[];
}) {
    return (
        <section className="min-w-0 rounded-[20px] border border-line bg-white p-4 shadow-card sm:p-5">
            <h2 className="break-words font-display text-xl font-extrabold tracking-tight text-navy-900">{title}</h2>
            <p className="mt-1.5 max-w-2xl break-words text-sm leading-relaxed text-ink-soft">{description}</p>
            {actions.length ? <div className="mt-3 flex flex-wrap gap-2">
                {actions.map((action, index) => <Link key={action.href} href={action.href} className={cn('inline-flex min-h-11 items-center rounded-xl px-3 py-2 text-sm font-bold', index === 0 ? 'bg-navy text-white hover:bg-navy-800' : 'border border-line text-navy-700 hover:bg-navy-50')}>{action.label}</Link>)}
            </div> : null}
        </section>
    );
}

const TOOLS = [
    { href: '/college-match', label: 'Find colleges', detail: 'Explore catalogue matches for your interests and budget.', icon: 'Compass' },
    { href: '/admission-calendar', label: 'Check dates', detail: 'Review source-linked exam and scholarship notices.', icon: 'CalendarDays' },
    { href: '/college-decision', label: 'Compare priorities', detail: 'Weigh options in a personal browser-based worksheet.', icon: 'ListChecks' },
    { href: '/career-explorer', label: 'Explore careers', detail: 'Research career paths, tasks and qualifications.', icon: 'Route' },
] as const;

export function DashboardTools() {
    return (
        <section aria-labelledby="student-tools-heading" className="min-w-0 space-y-3">
            <div className="rounded-[24px] bg-linear-to-br from-navy-900 via-navy-800 to-navy-600 p-5 text-white shadow-card sm:p-6">
                <p className="text-xs font-bold uppercase tracking-[0.13em] text-orange-200">YOUR PERSONAL WORKSPACE</p>
                <h2 id="student-tools-heading" className="mt-2 max-w-xl break-words font-display text-xl font-extrabold leading-tight text-white sm:text-2xl">Turn your shortlist into an action plan</h2>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-navy-50">Track target dates, application checklists and your own progress. Planner entries remain in this browser, separate from the saved items in your account.</p>
                <div className="mt-4 flex flex-wrap gap-2">
                <Link href="/admission-planner" className="inline-flex min-h-11 max-w-full flex-wrap items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-bold text-navy-900 hover:bg-navy-50">Open admission planner <ArrowRight className="h-4 w-4 shrink-0" aria-hidden /></Link>
                <Link href="/dashboard/application-readiness" className="inline-flex min-h-11 max-w-full flex-wrap items-center gap-2 rounded-xl border border-white/40 px-4 py-2 text-sm font-bold text-white hover:bg-white/10">Review saved applications <ArrowRight className="h-4 w-4 shrink-0" aria-hidden /></Link>
                </div>
                <p className="mt-2 text-xs text-navy-50">Application readiness uses your signed-in saved colleges and issuer notices; personal planner entries stay in this browser.</p>
            </div>
            <ul className="grid min-w-0 grid-cols-2 gap-2 xl:grid-cols-4">
                {TOOLS.map((tool) => (
                    <li key={tool.href} className="min-w-0">
                        <Link href={tool.href} className="group flex h-full min-w-0 flex-col items-start gap-2.5 rounded-2xl border border-line bg-white p-3 shadow-xs transition-colors hover:border-navy-200 hover:bg-navy-50/60 sm:p-3.5">
                            <div className="shrink-0"><IconTile icon={tool.icon} tone="navy" size="sm" /></div>
                            <div className="min-w-0 flex-1">
                                <span className="flex items-center gap-1.5 break-words text-sm font-bold text-navy-900">{tool.label}<ArrowRight className="h-3.5 w-3.5 shrink-0 text-navy-600" aria-hidden /></span>
                                <span className="mt-1 block break-words text-xs leading-relaxed text-ink-soft">{tool.detail}</span>
                            </div>
                        </Link>
                    </li>
                ))}
            </ul>
        </section>
    );
}
