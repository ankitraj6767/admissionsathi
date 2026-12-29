import type { ReactNode } from 'react';
import { ArrowRight, type LucideIcon } from 'lucide-react';
import { IntentLink as Link } from '@/components/ui/intent-link';

export interface DecisionJourneyStep {
    title: string;
    icon: LucideIcon;
    status?: string;
    detail: string;
    action: string;
    href: string;
    secondary?: { action: string; href: string };
}

/** A server-rendered, task-first decision guide for public detail pages.
 * The caller supplies reviewed labels and links; no completeness or odds
 * are inferred, and this component requires no client state or data reads. */
export function DecisionJourney({
    id, eyebrow, title, description, steps, footer,
}: {
    id: string;
    eyebrow: string;
    title: string;
    description: string;
    steps: readonly DecisionJourneyStep[];
    footer?: ReactNode;
}) {
    const actionClass = 'group flex min-h-11 min-w-0 flex-1 flex-col rounded-[15px] p-3 hover:bg-navy-50/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600 sm:p-3.5';

    return (
        <section id={id} aria-labelledby={`${id}-title`} className="min-w-0 overflow-hidden rounded-[24px] border border-navy-100 bg-white shadow-card">
            <div className="bg-linear-to-r from-navy-900 to-navy-700 p-4 text-white sm:p-5">
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-white/85">{eyebrow}</p>
                <h2 id={`${id}-title`} className="mt-1 break-words font-display text-xl font-extrabold tracking-tight text-white sm:text-2xl">{title}</h2>
                <p className="mt-1 max-w-3xl text-sm leading-relaxed text-white/90">{description}</p>
            </div>
            <ol className={`grid min-w-0 gap-2.5 bg-navy-50/40 p-3 sm:gap-3 sm:p-4 ${steps.length === 3 ? 'grid-cols-[repeat(auto-fit,minmax(min(100%,210px),1fr))]' : 'sm:grid-cols-2'}`}>
                {steps.map((step, index) => {
                    const Icon = step.icon;
                    const actionId = `${id}-step-${index + 1}-action`;
                    const detailId = `${id}-step-${index + 1}-detail`;
                    const statusId = `${id}-step-${index + 1}-status`;
                    return (
                        <li key={step.title} className="flex min-w-0 flex-col rounded-2xl border border-line bg-white">
                            <Link href={step.href} aria-labelledby={actionId} aria-describedby={step.status ? `${statusId} ${detailId}` : detailId} className={actionClass}>
                                <div className="flex min-w-0 items-center gap-2.5">
                                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-navy-50 text-navy-700"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                                    <div className="min-w-0 flex-1">
                                        <p aria-hidden="true" className="text-[10px] font-bold uppercase tracking-[0.1em] text-navy-600">Step {String(index + 1).padStart(2, '0')}</p>
                                        <h3 className="break-words text-sm font-extrabold leading-snug text-navy-900"><span className="sr-only">Step {index + 1}: </span>{step.title}</h3>
                                    </div>
                                </div>
                                {step.status ? <p id={statusId} className="mt-2 break-words text-xs font-bold leading-relaxed text-navy-700">{step.status}</p> : null}
                                <p id={detailId} className="mt-1 flex-1 break-words text-xs leading-relaxed text-ink-soft">{step.detail}</p>
                                <span id={actionId} className="mt-2 inline-flex min-w-0 items-center justify-between gap-2 text-sm font-bold text-navy-700 group-hover:underline group-hover:underline-offset-2"><span className="min-w-0 break-words">{step.action}</span><ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" /></span>
                            </Link>
                            {step.secondary ? <div className="mx-3 border-t border-line sm:mx-3.5"><Link href={step.secondary.href} className="inline-flex min-h-11 max-w-full items-center break-words py-1 text-xs font-bold text-navy-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">{step.secondary.action}</Link></div> : null}
                        </li>
                    );
                })}
            </ol>
            {footer ? <div className="border-t border-navy-100 px-4 sm:px-5">{footer}</div> : null}
        </section>
    );
}
