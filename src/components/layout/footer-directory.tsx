'use client';

import { useDirectoryNavigation } from '@/hooks/use-directory-navigation';

/**
 * Directory indexes for the SEO landing pages.
 *
 * These are route-level, not content rows, so they are declared here rather than
 * managed as a navigation menu — a missing menu record should never make a
 * published landing page unreachable.
 */
const DIRECTORY_LINKS = [
    { label: 'Colleges by state', href: '/colleges/state' },
    { label: 'Colleges by city', href: '/colleges/city' },
    { label: 'Colleges by course', href: '/colleges/course' },
    { label: 'Colleges by exam', href: '/colleges/exam' },
    { label: 'Courses by stream', href: '/courses/category' },
    { label: 'Courses by level', href: '/courses/level' },
    { label: 'Exams by category', href: '/exams/category' },
    { label: 'Scholarships by course', href: '/scholarships/course' },
    { label: 'Counselling by state', href: '/counselling/state' },
];

interface LocationLink {
    id: string;
    slug: string;
    name: string;
}

export function FooterDirectory({ states, cities }: { states: LocationLink[]; cities: LocationLink[] }) {
    const navigate = useDirectoryNavigation();

    return (
        <div onClick={navigate} className="mt-8 space-y-5 border-t border-white/15 pt-6">
            {states.length > 0 ? (
                <div>
                    <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-white/80">
                        Colleges by state
                    </p>
                    <div className="flex flex-wrap gap-x-3 gap-y-1.5">
                        {states.map((state) => (
                            <a
                                key={state.id}
                                href={`/colleges/state/${state.slug}`}
                                className="inline-flex min-h-8 items-center text-xs text-white/75 hover:text-white hover:underline"
                            >
                                Colleges in {state.name}
                            </a>
                        ))}
                    </div>
                </div>
            ) : null}

            {cities.length > 0 ? (
                <div>
                    <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-white/80">
                        Colleges by city
                    </p>
                    <div className="flex flex-wrap gap-x-3 gap-y-1.5">
                        {cities.map((city) => (
                            <a
                                key={city.id}
                                href={`/colleges/city/${city.slug}`}
                                className="inline-flex min-h-8 items-center text-xs text-white/75 hover:text-white hover:underline"
                            >
                                Colleges in {city.name}
                            </a>
                        ))}
                    </div>
                </div>
            ) : null}

            {/* Directory indexes. Kept in the footer so every landing
                page is reachable by a crawler from any page. */}
            <div>
                <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-white/80">
                    Browse directories
                </p>
                <div className="flex flex-wrap gap-x-3 gap-y-1.5">
                    {DIRECTORY_LINKS.map((link) => (
                        <a
                            key={link.href}
                            href={link.href}
                            className="inline-flex min-h-8 items-center text-xs text-white/75 hover:text-white hover:underline"
                        >
                            {link.label}
                        </a>
                    ))}
                </div>
            </div>
        </div>
    );
}

interface FooterColumn {
    id: string;
    label: string;
    children: { id: string; label: string; url: string }[];
}

export function FooterColumns({ columns }: { columns: FooterColumn[] }) {
    const navigate = useDirectoryNavigation();
    return (
        <nav aria-label="Footer navigation" onClick={navigate} className="grid min-w-0 grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
            {columns.map((column) => (
                <div key={column.id}>
                    <p className="mb-3 text-sm font-bold text-white">
                        {column.label}
                    </p>
                    <ul className="space-y-1">
                        {column.children.map((link) => (
                            <li key={link.id}>
                                <a
                                    href={link.url}
                                    className="inline-flex min-h-9 items-center text-sm leading-snug text-white/80 transition-colors hover:text-white hover:underline"
                                >
                                    {link.label}
                                </a>
                            </li>
                        ))}
                    </ul>
                </div>
            ))}
        </nav>
    );
}
