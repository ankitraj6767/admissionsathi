import type { Metadata } from 'next';
import { NotFoundContent } from '@/components/layout/not-found-content';

export const metadata: Metadata = {
    title: 'Page not found',
    robots: { index: false, follow: false },
};

/** Framework fallback is also emitted for the internal error route. */
export default function NotFound() {
    return (
        <main id="main-content" className="flex-1">
            <NotFoundContent />
        </main>
    );
}
