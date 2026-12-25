import { Card, Skeleton } from '@/components/ui/primitives';

export function DashboardLoadingPanel({ label, kind = 'rows' }: {
    label: string;
    kind?: 'overview' | 'rows' | 'cards' | 'profile';
}) {
    return (
        <div className="min-w-0 space-y-4">
            <p role="status" className="flex items-center gap-2 text-sm font-semibold text-navy-700">
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-navy motion-safe:animate-pulse" />
                Loading {label}…
            </p>
            <div aria-busy="true" className="min-w-0 space-y-4">
                <div className="rounded-[24px] border border-line bg-white p-4 shadow-card sm:p-5">
                    <Skeleton className="h-5 w-3/4 max-w-xs" />
                    <Skeleton className="mt-3 h-3 w-full max-w-lg" />
                    <Skeleton className="mt-2 h-3 w-2/3 max-w-sm" />
                    <div className="mt-4 flex flex-wrap gap-2">
                        <Skeleton className="h-11 w-full max-w-[180px] rounded-xl" />
                        {kind !== 'profile' ? <Skeleton className="h-11 w-full max-w-[144px] rounded-xl" /> : null}
                    </div>
                </div>

                {kind === 'overview' ? (
                    <>
                        <div className="grid min-w-0 grid-cols-2 gap-2 xl:grid-cols-4">{[0, 1, 2, 3].map(index => <Skeleton key={index} className="h-24 w-full rounded-2xl" />)}</div>
                        <div className="grid min-w-0 grid-cols-2 gap-2 xl:grid-cols-4">{[0, 1, 2, 3].map(index => <Skeleton key={index} className="h-28 w-full rounded-2xl" />)}</div>
                    </>
                ) : null}

                {kind === 'profile' ? (
                    <Card>
                        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                            {Array.from({ length: 8 }, (_, index) => <div key={index} className="min-w-0"><Skeleton className="h-3 w-1/2" /><Skeleton className="mt-2 h-11 w-full rounded-xl" /></div>)}
                        </div>
                    </Card>
                ) : (
                    <div className={kind === 'cards' ? 'grid min-w-0 gap-3 xl:grid-cols-2' : 'min-w-0 space-y-4'}>
                        {Array.from({ length: kind === 'cards' ? 4 : 2 }, (_, index) => (
                            <Card key={index} className="min-w-0">
                                <Skeleton className="h-4 w-1/2 max-w-[180px]" />
                                <Skeleton className="mt-2 h-3 w-full max-w-[220px]" />
                                <div className="mt-3 space-y-2">
                                    {Array.from({ length: 3 }, (_, row) => (
                                        <div key={row} className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3">
                                            <div className="min-w-0 flex-1">
                                                <Skeleton className="h-4 w-full max-w-[190px]" />
                                                <Skeleton className="mt-2 h-3 w-2/3 max-w-[120px]" />
                                            </div>
                                            <Skeleton className="h-8 w-16 shrink-0 rounded-xl" />
                                        </div>
                                    ))}
                                </div>
                            </Card>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
