'use client';

import { useEffect } from 'react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { reportClientError } from '@/lib/observability/report-client';

/**
 * Error boundary for every public route. The site header/footer from the
 * layout stay mounted, so visitors keep their navigation.
 */
export default function PublicError({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    useEffect(() => {
        reportClientError(error, { boundary: 'public' });
    }, [error]);

    return (
        <div className="shell flex min-h-[55vh] flex-col items-center justify-center py-10 text-center sm:py-16">
            <div role="alert" className="w-full max-w-xl rounded-[28px] border border-line bg-white p-5 shadow-card sm:p-8">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-50 text-orange-700">
                    <AlertTriangle className="h-8 w-8" aria-hidden="true" />
                </span>

                <h1 className="mt-6 text-2xl font-extrabold text-ink sm:text-3xl">
                    This page could not be loaded
                </h1>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-soft">
                    We couldn’t finish loading your request. Try again, or use the search and directory links below. If this continues, share the reference with support.
                </p>

                {error.digest ? (
                    <p className="mt-3 text-xs text-ink-soft">
                        Reference: <code className="break-all rounded bg-muted px-1.5 py-0.5">{error.digest}</code>
                    </p>
                ) : null}

                <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                    <Button type="button" onClick={reset}>
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        Try again
                    </Button>
                    <Button asChild variant="outline">
                        <Link href="/search">Search the site</Link>
                    </Button>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t border-line pt-4 text-sm font-semibold text-navy-700">
                    <Link href="/" className="inline-flex min-h-11 items-center hover:underline">Back to home</Link>
                    <Link href="/colleges" className="inline-flex min-h-11 items-center hover:underline">Browse colleges</Link>
                    <Link href="/contact" className="inline-flex min-h-11 items-center hover:underline">Contact support</Link>
                </div>
            </div>
        </div>
    );
}
