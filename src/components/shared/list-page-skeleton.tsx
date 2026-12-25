import { CardSkeleton, Skeleton } from '@/components/ui/primitives';

/**
 * Compact catalogue fallback, matching the listing's header and card geometry.
 * Keep the existing route-group loading boundaries (never wrap detail 404s).
 */
export function ListPageSkeleton({ withFilters = true, layout = 'list', label = 'directory' }: {
    withFilters?: boolean;
    layout?: 'list' | 'tiles-2' | 'tiles-3';
    label?: string;
}) {
    return (
        <>
            <div className="border-b border-navy-100 bg-linear-to-br from-white via-navy-50/70 to-orange-50/40">
                <div className="shell py-5 sm:py-7">
                    <Skeleton className="h-3 w-32" />
                    <p role="status" className="mt-3 flex items-center gap-2 text-sm font-bold text-navy-800">
                        <span aria-hidden="true" className="inline-flex h-2.5 w-2.5 rounded-full bg-navy motion-safe:animate-pulse" />
                        Loading {label}…
                    </p>
                    <Skeleton className="mt-3 h-8 w-3/4 max-w-md" />
                    <Skeleton className="mt-3 h-4 w-full max-w-xl" />
                    <Skeleton className="mt-5 h-12 w-full max-w-2xl rounded-2xl" />
                </div>
            </div>
            <div className="shell py-6" aria-busy="true">
                <div className={withFilters ? 'grid min-w-0 gap-5 lg:grid-cols-[240px_minmax(0,1fr)]' : 'grid min-w-0 gap-5'}>
                    {withFilters ? (
                        <>
                            <Skeleton className="h-11 w-28 rounded-xl lg:hidden" />
                            <div aria-hidden="true" className="hidden rounded-panel border border-line bg-white p-4 shadow-card lg:block">
                                <Skeleton className="mb-4 h-5 w-24" />
                                {Array.from({ length: 4 }, (_, index) => <div key={index} className="border-t border-line py-4"><Skeleton className="mb-3 h-4 w-3/5" /><Skeleton className="mb-2 h-3 w-full" /><Skeleton className="h-3 w-4/5" /></div>)}
                            </div>
                        </>
                    ) : <Skeleton className="h-12 w-full rounded-2xl" />}
                    <div className="min-w-0">
                        <Skeleton className="mb-4 h-14 w-full rounded-2xl" />
                        <div className={layout === 'tiles-3' ? 'grid gap-3 sm:grid-cols-2 xl:grid-cols-3' : layout === 'tiles-2' ? 'grid gap-3 sm:grid-cols-2' : 'space-y-3'}>
                            {Array.from({ length: 4 }, (_, index) => (
                                <CardSkeleton key={index} lines={4} className="min-w-0" />
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
