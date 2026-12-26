import { Skeleton } from '@/components/ui/primitives';

/** A deliberately data-free, accessible placeholder for independently streamed admin panels. */
export function AdminContentLoading({ label = 'Loading records', height = 'h-64' }: { label?: string; height?: string }) {
    return <div role="status" aria-busy="true" className="space-y-2">
        <span className="sr-only">{label}</span>
        <Skeleton className={'w-full rounded-[14px] ' + height} />
    </div>;
}
