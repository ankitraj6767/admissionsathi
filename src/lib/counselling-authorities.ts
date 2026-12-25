import { OFFICIAL_COUNSELLING_ROUTES, type CounsellingDiscipline, type OfficialCounsellingRoute } from '@/config/counselling-authorities';

export type CounsellingAuthorityFilter = { scope: 'all' | 'national' | 'state'; state: string; discipline: 'all' | CounsellingDiscipline };
export const DEFAULT_AUTHORITY_FILTER: CounsellingAuthorityFilter = { scope: 'all', state: 'all', discipline: 'all' };

const OFFICIAL_HOSTS = new Set([
    'josaa.nic.in', 'csab.nic.in', 'mcc.nic.in', 'aaccc.gov.in',
    'bceceboard.bihar.gov.in', 'jacdelhi.admissions.nic.in', 'gujacpc.admissions.nic.in',
    'www.hstes.org.in', 'cetonline.karnataka.gov.in', 'cee.kerala.gov.in', 'cetcell.mahacet.org',
    'ojee.nic.in', 'www.tneaonline.org', 'static.tneaonline.org', 'govt-diffabled.tneaonline.org', 'wbjeeb.nic.in',
    'jeemain.nta.nic.in', 'jeeadv.ac.in', 'neet.nta.nic.in',
]);

export function officialCounsellingUrl(raw: unknown): string | null {
    if (typeof raw !== 'string' || raw.length > 1500) return null;
    try {
        const url = new URL(raw);
        if (url.protocol !== 'https:' || url.username || url.password || url.port || !OFFICIAL_HOSTS.has(url.hostname)) return null;
        return url.href;
    } catch { return null; }
}

export function reviewedCounsellingRoutes(): OfficialCounsellingRoute[] {
    return OFFICIAL_COUNSELLING_ROUTES.filter(route => Boolean(officialCounsellingUrl(route.portalUrl) && officialCounsellingUrl(route.sourceUrl) && (!route.additionalSource || officialCounsellingUrl(route.additionalSource.url))));
}

export function reviewedStateCounsellingRoutes(stateSlug: string): OfficialCounsellingRoute[] {
    return reviewedCounsellingRoutes().filter(route => route.scope === 'state' && route.state?.slug === stateSlug);
}

export function reviewedCounsellingStates(): { slug: string; name: string }[] {
    return [...new Map(reviewedCounsellingRoutes().flatMap(route => route.state ? [[route.state.slug, route.state] as const] : [])).values()]
        .sort((a, b) => a.name.localeCompare(b.name));
}

export function filterCounsellingAuthorities(routes: readonly OfficialCounsellingRoute[], filter: CounsellingAuthorityFilter): OfficialCounsellingRoute[] {
    return routes.filter(route => (filter.scope === 'all' || route.scope === filter.scope)
        && (filter.state === 'all' || route.state?.slug === filter.state)
        && (filter.discipline === 'all' || route.disciplines.includes(filter.discipline)));
}
