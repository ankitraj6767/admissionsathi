import { IntentLink as Link } from '@/components/ui/intent-link';
import { Compass, GraduationCap, Building2, FileText, CalendarCheck, BookOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';

const SUGGESTIONS = [
    { href: '/colleges', label: 'Browse colleges', icon: Building2 },
    { href: '/courses', label: 'Explore courses', icon: GraduationCap },
    { href: '/exams', label: 'Entrance exams', icon: FileText },
    { href: '/college-match', label: 'Find college matches', icon: Compass },
    { href: '/admission-planner', label: 'Plan applications', icon: CalendarCheck },
    { href: '/resources', label: 'Study resources', icon: BookOpen },
];

export function NotFoundContent() {
    return (
        <div className="shell flex min-h-[55vh] flex-col items-center justify-center py-10 text-center sm:py-16">
            <p className="rounded-pill bg-navy-50 px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] text-navy-700">Error 404</p>
            <h1 className="mt-2 text-3xl font-extrabold text-ink sm:text-4xl">
                We could not find that page
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-soft">
                The link may be outdated or the page may have moved. Try a search, or start from one of
                the sections below.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Button asChild>
                    <Link href="/">Back to home</Link>
                </Button>
                <Button asChild variant="outline">
                    <Link href="/search">Search the site</Link>
                </Button>
            </div>

            <ul className="mt-6 grid w-full max-w-3xl grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
                {SUGGESTIONS.map(({ href, label, icon: Icon }) => (
                    <li key={href}>
                        <Link
                            href={href}
                            className="flex h-full min-w-0 min-h-[84px] flex-col items-center justify-center gap-2 rounded-2xl border border-line bg-white p-3 text-sm font-semibold text-navy-900 shadow-xs transition-colors hover:border-navy-200 hover:bg-navy-50/50"
                        >
                            <Icon className="h-5 w-5 text-navy-600" aria-hidden="true" />
                            {label}
                        </Link>
                    </li>
                ))}
            </ul>
        </div>
    );
}
