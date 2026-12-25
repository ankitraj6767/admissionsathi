import { CAREER_PATHWAYS, type CareerPathway, type CareerSector, type CareerStage } from '@/config/career-explorer';

export const MAX_CAREER_SHORTLIST = 3;
export type CareerFilters = { stage: CareerStage | 'all'; sector: CareerSector | 'all'; query: string };
export const EMPTY_CAREER_FILTERS: CareerFilters = { stage: 'all', sector: 'all', query: '' };
const normalize = (text: string) => text.normalize('NFKC').toLowerCase()
    .replace(/\./g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function filterCareers(filters: CareerFilters, pathways: readonly CareerPathway[] = CAREER_PATHWAYS): CareerPathway[] {
    const tokens = normalize(filters.query.slice(0, 100)).split(/\s+/).filter(Boolean);
    return pathways.filter((pathway) => {
        if (filters.stage !== 'all' && !pathway.stages.includes(filters.stage)) return false;
        if (filters.sector !== 'all' && pathway.sector !== filters.sector) return false;
        const searchable = normalize([pathway.title, ...pathway.keywords, pathway.explore, pathway.work].join(' '));
        return tokens.every((token) => searchable.includes(token));
    });
}
export function toggleCareerShortlist(current: readonly string[], id: string, pathways: readonly CareerPathway[] = CAREER_PATHWAYS): string[] {
    const allowed = new Set(pathways.map((pathway) => pathway.id));
    const clean = [...new Set(current.filter((value) => allowed.has(value)))].slice(0, MAX_CAREER_SHORTLIST);
    if (!allowed.has(id)) return clean;
    if (clean.includes(id)) return clean.filter((value) => value !== id);
    return clean.length >= MAX_CAREER_SHORTLIST ? clean : [...clean, id];
}
export function shortlistedCareers(ids: readonly string[], pathways: readonly CareerPathway[] = CAREER_PATHWAYS): CareerPathway[] {
    return [...new Set(ids)].slice(0, MAX_CAREER_SHORTLIST)
        .flatMap((id) => pathways.find((pathway) => pathway.id === id) ?? []);
}
