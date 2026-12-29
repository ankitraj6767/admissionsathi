import { connection } from 'next/server';
import { Suspense } from 'react';
import { SiteHeader } from '@/components/layout/site-header';
import { SiteFooter } from '@/components/layout/site-footer';
import { Skeleton } from '@/components/ui/primitives';
import { getLayoutSettings } from '@/services/public-layout.service';
import { siteMetadata } from '@/lib/site-metadata';

export async function generateMetadata() {
    // Offline builds must never freeze the empty database fallback.
    if (!process.env.MONGODB_URI) await connection();
    return siteMetadata(await getLayoutSettings());
}

function HeaderFallback() {
    return (
        <div data-public-site-header aria-hidden className="sticky top-0 z-50 border-b border-line bg-white">
            {/* Reserve the utility row and navigation row, not just the latter.
                The real header is streamed asynchronously and is at least 96px. */}
            <div className="h-8 border-b border-line bg-navy-50">
                <div className="header-shell flex h-full items-center justify-between">
                    <Skeleton className="h-3 w-56 max-w-[70vw]" />
                    <Skeleton className="hidden h-3 w-44 xl:block" />
                </div>
            </div>
            <div className="header-shell flex h-16 items-center justify-between gap-2">
                <Skeleton className="h-9 w-40 max-w-[55vw]" />
                <Skeleton className="hidden h-7 w-[420px] max-w-[40vw] xl:block" />
                <div className="flex shrink-0 gap-2"><Skeleton className="h-11 w-11" /><Skeleton className="h-11 w-11" /></div>
            </div>
        </div>
    );
}

export default function PublicLayout({ children }: { children: React.ReactNode }) {
    return (
        <div className="flex min-h-dvh flex-col bg-page">
            <Suspense fallback={<HeaderFallback />}>
                <SiteHeader />
            </Suspense>

            <main id="main-content" tabIndex={-1} className="flex-1">
                {children}
            </main>

            <Suspense fallback={<div className="h-80 bg-navy-800" />}>
                <SiteFooter />
            </Suspense>
        </div>
    );
}
