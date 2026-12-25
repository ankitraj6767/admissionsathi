import { Skeleton } from '@/components/ui/primitives';

export default function CollegeMatchLoading() {
    return (
        <div role="status" aria-label="Loading college matcher">
            <div className="bg-navy-800 py-6">
                <div className="shell space-y-3">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-11 max-w-xl" />
                    <Skeleton className="h-5 max-w-2xl" />
                </div>
            </div>
            <div className="shell space-y-5 py-6">
                <div className="rounded-panel border border-line bg-white p-4 shadow-card">
                    <div className="grid grid-cols-2 gap-2"><Skeleton className="h-14" /><Skeleton className="h-14" /><Skeleton className="h-14" /><Skeleton className="h-14" /></div>
                    <div className="mt-4 grid grid-cols-3 gap-2"><Skeleton className="h-12" /><Skeleton className="h-12" /><Skeleton className="h-12" /></div>
                    <Skeleton className="mt-6 h-8 max-w-md" />
                    <Skeleton className="mt-3 h-4 max-w-xl" />
                    <Skeleton className="mt-5 h-12 max-w-lg" />
                    <Skeleton className="mt-4 h-12 max-w-lg" />
                </div>
                <div className="grid gap-3 sm:grid-cols-3"><Skeleton className="h-40" /><Skeleton className="h-40" /><Skeleton className="h-40" /></div>
            </div>
            <span className="sr-only">Loading published catalogue options…</span>
        </div>
    );
}
