import { IntentLink as Link } from '@/components/ui/intent-link';
import { ChevronRight } from 'lucide-react';
import { Icon } from '@/components/ui/icon';

export interface AdminPageHeaderProps {
    title: string;
    description?: string;
    icon?: string;
    breadcrumbs?: { label: string; href?: string }[];
    actions?: React.ReactNode;
}

export function AdminPageHeader({
    title,
    description,
    icon,
    breadcrumbs = [],
    actions,
}: AdminPageHeaderProps) {
    return (
        <header className="mb-5 min-w-0 rounded-2xl border border-line bg-white px-3 py-3 shadow-card sm:px-5 sm:py-4">
            {breadcrumbs.length > 0 ? (
                <nav aria-label="Breadcrumb" className="mb-3">
                    <ol className="flex flex-wrap items-center gap-1 text-xs text-ink-soft">
                        <li className="flex min-w-0 max-w-full items-center gap-1">
                            <Link href="/admin" className="inline-flex min-h-8 items-center rounded px-1 hover:text-navy-700 focus-visible:outline-2 focus-visible:outline-navy-500">
                                Admin
                            </Link>
                            <ChevronRight className="h-3 w-3 shrink-0" aria-hidden />
                        </li>
                        {breadcrumbs.map((item, index) => (
                            <li key={`${item.label}-${index}`} className="flex min-w-0 max-w-full items-center gap-1">
                                {item.href && index < breadcrumbs.length - 1 ? (
                                    <Link href={item.href} className="inline-flex min-h-8 items-center rounded px-1 hover:text-navy-700 focus-visible:outline-2 focus-visible:outline-navy-500">
                                        {item.label}
                                    </Link>
                                ) : (
                                    <span aria-current={index === breadcrumbs.length - 1 ? 'page' : undefined} className="min-w-0 break-words font-semibold text-ink">{item.label}</span>
                                )}
                                {index < breadcrumbs.length - 1 ? (
                                    <ChevronRight className="h-3 w-3 shrink-0" aria-hidden />
                                ) : null}
                            </li>
                        ))}
                    </ol>
                </nav>
            ) : null}

            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                    {icon ? (
                        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-navy-100 bg-navy-50 text-navy-700">
                            <Icon name={icon} className="h-4.5 w-4.5" />
                        </span>
                    ) : null}
                    <div className="min-w-0">
                        <h1 className="break-words font-display text-xl font-extrabold leading-tight tracking-tight text-navy-800 sm:text-2xl">{title}</h1>
                        {description ? (
                            <p className="mt-1 max-w-3xl text-sm leading-relaxed text-ink-soft">{description}</p>
                        ) : null}
                    </div>
                </div>

                {actions ? <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2 lg:shrink-0">{actions}</div> : null}
            </div>
        </header>
    );
}
