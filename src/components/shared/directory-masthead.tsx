import type { ReactNode } from 'react';
import { IntentLink as Link } from '@/components/ui/intent-link';

/**
 * Search-first directory identity. Server-rendered so visual chrome does not
 * bring the generic image-banner client component into the directory bundle.
 * The search controls keep their existing URL composition provider.
 */
export function DirectoryMasthead({
    section,
    eyebrow,
    title,
    description,
    children,
}: {
    section: 'Colleges' | 'Courses' | 'Exams';
    eyebrow: string;
    title: string;
    description: string;
    children: ReactNode;
}) {
    return (
        <section data-directory-masthead className="relative z-20 border-b border-navy-100 bg-linear-to-br from-white via-navy-50/80 to-white">
            <div className="shell py-4 sm:py-5 lg:py-7">
                <nav aria-label="Breadcrumb" className="mb-3">
                    <ol className="flex flex-wrap items-center gap-2 text-xs font-medium text-ink-soft">
                        <li><Link href="/" className="rounded-sm hover:text-navy-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">Home</Link></li>
                        <li aria-hidden="true" className="text-ink-soft">/</li>
                        <li aria-current="page" className="font-semibold text-navy-800">{section}</li>
                    </ol>
                </nav>
                <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center lg:gap-10">
                    <div className="min-w-0">
                        <p className="mb-1.5 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.11em] text-navy-700">
                            <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-orange-600"/>
                            {eyebrow}
                        </p>
                        <h1 className="break-words font-display text-[28px] font-extrabold leading-tight tracking-tight text-navy-900 sm:text-4xl lg:text-[42px]">{title}</h1>
                        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">{description}</p>
                    </div>
                    <div className="relative z-30 min-w-0 rounded-2xl border border-navy-100 bg-white p-2 shadow-card sm:p-3">
                        {children}
                    </div>
                </div>
            </div>
        </section>
    );
}

/** Shared result header with the supplied, unmodified status semantics. */
export function DirectoryResultsToolbar({
    heading,
    headingId,
    status,
    children,
}: {
    heading: string;
    headingId?: string;
    status: ReactNode;
    children: ReactNode;
}) {
    return (
        <div data-directory-results-toolbar className="mb-4 flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-panel border border-line bg-white px-3 py-2.5 shadow-xs sm:gap-3 sm:px-4 sm:py-3">
            <div className="min-w-0">
                <h2 id={headingId} className="font-display text-base font-extrabold leading-tight text-navy-900 sm:text-lg">{heading}</h2>
                <div className="mt-0.5">{status}</div>
            </div>
            <div className="min-w-0 max-w-full">{children}</div>
        </div>
    );
}
