import type { ReactNode } from 'react';
import type { OfficialCounsellingRoute } from '@/config/counselling-authorities';
import { officialCounsellingUrl } from '@/lib/counselling-authorities';

export function OfficialAuthorityLink({ href, children }: { href: string; children: ReactNode }) {
    const url = officialCounsellingUrl(href);
    if (!url) return <span className="text-sm text-ink-soft">Official link unavailable</span>;
    return <a href={url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" className="inline-flex min-h-11 items-center break-words text-sm font-bold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2">{children}<span className="sr-only"> (official website, opens new tab)</span></a>;
}

export function OfficialRouteCard({ route }: { route: OfficialCounsellingRoute }) {
    const portal = officialCounsellingUrl(route.portalUrl);
    return <article id={route.id} className="flex min-w-0 scroll-mt-28 flex-col rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
        <p className="text-xs font-bold uppercase tracking-wide text-navy-600">{route.scope === 'national' ? 'National / central route' : route.state?.name + ' · selected state route'}</p>
        <h3 className="mt-1 break-words text-lg font-extrabold leading-snug text-navy-900">{route.name}</h3>
        <p className="mt-1 text-xs text-ink-soft">{route.authority}</p>
        <ul className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-navy-800">{route.disciplines.map(discipline => <li key={discipline} className="rounded-full border border-line bg-navy-50/40 px-3 py-1.5">{discipline}</li>)}</ul>
        <p className="mt-3 text-sm leading-relaxed text-ink-soft">{route.coverage}</p>
        <div className="my-3 rounded-xl border border-line bg-muted/30 p-3 text-sm leading-relaxed text-ink-soft"><strong className="text-navy-900">Exam vs seat allocation: </strong>{route.examContext}</div>
        {route.portalNote && <p className="mb-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-950">{route.portalNote}</p>}
        <div className="mt-auto border-t border-line pt-2">
            <OfficialAuthorityLink href={route.portalUrl}>Visit {route.name} official portal</OfficialAuthorityLink>
            <p className="break-all text-xs text-ink-soft">{portal ? new URL(portal).hostname : 'Official portal unverified'}</p>
            <div><OfficialAuthorityLink href={route.sourceUrl}>{route.sourceLabel}</OfficialAuthorityLink></div>
            {route.additionalSource && <div><OfficialAuthorityLink href={route.additionalSource.url}>{route.additionalSource.label}</OfficialAuthorityLink></div>}
            <p className="text-xs leading-relaxed text-ink-soft">Current opening dates, fees and seat availability are not verified here. Read the latest cycle’s issuer notices.</p>
        </div>
    </article>;
}
