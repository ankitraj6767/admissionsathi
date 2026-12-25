import { IntentLink as Link } from '@/components/ui/intent-link';
import { IconTile } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

export function DirectoryResultsBar({ total, singular, plural, keyword, context, clearHref }: {
    total: number;
    singular: string;
    plural: string;
    keyword?: string;
    context?: string;
    clearHref?: string;
}) {
    return (
        <div className="mb-4 flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-white p-3 shadow-xs sm:px-4">
            <div role="status" className="min-w-0 text-sm text-ink-soft">
                <p className="break-words"><span className="font-extrabold text-navy-900 tabular-nums">{total.toLocaleString('en-IN')}</span> published {total === 1 ? singular : plural}{keyword ? <> matching <span className="font-semibold text-ink">“{keyword}”</span></> : null}</p>
                {context ? <p className="mt-0.5 break-words text-xs text-ink-soft">{context}</p> : null}
            </div>
            {clearHref ? (
                <Link href={clearHref} className="inline-flex min-h-10 items-center px-1 text-xs font-bold text-navy-700 hover:underline">Reset filters</Link>
            ) : null}
        </div>
    );
}

type DirectoryAction = { label: string; href: string };

export function DirectoryEmpty({ icon, title, description, actions }: {
    icon: string;
    title: string;
    description: string;
    actions: readonly DirectoryAction[];
}) {
    return (
        <section aria-labelledby="directory-empty-title" className="rounded-[24px] border border-line bg-white p-5 shadow-card sm:p-8">
            <div className="flex min-w-0 flex-col items-center text-center sm:flex-row sm:items-start sm:gap-5 sm:text-left">
                <div className="shrink-0"><IconTile icon={icon} tone="navy" size="lg" /></div>
                <div className="min-w-0">
                    <h2 id="directory-empty-title" className="mt-3 break-words font-display text-xl font-extrabold tracking-tight text-navy-900 sm:mt-0">{title}</h2>
                    <p className="mt-2 max-w-2xl break-words text-sm leading-relaxed text-ink-soft">{description}</p>
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                        {actions.map((action, index) => (
                            <Link key={action.href} href={action.href} className={cn('inline-flex min-h-11 items-center rounded-xl px-4 py-2 text-sm font-bold transition-colors', index === 0 ? 'bg-navy text-white hover:bg-navy-800' : 'border border-line bg-white text-navy-700 hover:bg-navy-50')}>
                                {action.label}
                            </Link>
                        ))}
                    </div>
                </div>
            </div>
        </section>
    );
}
