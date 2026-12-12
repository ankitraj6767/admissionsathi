'use client';

import { IntentLink as Link } from '@/components/ui/intent-link';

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
    if (!states.length && !cities.length) return null;

    return (
        <div className="mt-8 space-y-3 border-t border-white/10 pt-6">
            {states.length > 0 ? (
                <div>
                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-white/60">
                        Colleges by state
                    </p>
                    <div className="flex flex-wrap gap-x-3 gap-y-1.5">
                        {states.map((state) => (
                            <Link
                                key={state.id}
                                href={`/colleges/state/${state.slug}`}
                                className="text-[11.5px] text-white/60 hover:text-orange"
                            >
                                Colleges in {state.name}
                            </Link>
                        ))}
                    </div>
                </div>
            ) : null}

            {cities.length > 0 ? (
                <div>
                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-white/60">
                        Colleges by city
                    </p>
                    <div className="flex flex-wrap gap-x-3 gap-y-1.5">
                        {cities.map((city) => (
                            <Link
                                key={city.id}
                                href={`/colleges/city/${city.slug}`}
                                className="text-[11.5px] text-white/60 hover:text-orange"
                            >
                                Colleges in {city.name}
                            </Link>
                        ))}
                    </div>
                </div>
            ) : null}

            {/* Directory indexes. Kept in the footer so every landing
                page is reachable by a crawler from any page. */}
            <div>
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-white/60">
                    Browse directories
                </p>
                <div className="flex flex-wrap gap-x-3 gap-y-1.5">
                    {DIRECTORY_LINKS.map((link) => (
                        <Link
                            key={link.href}
                            href={link.href}
                            className="text-[11.5px] text-white/60 hover:text-orange"
                        >
                            {link.label}
                        </Link>
                    ))}
                </div>
            </div>
        </div>
    );
}
