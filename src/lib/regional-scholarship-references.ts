import 'server-only';
import manifest from '../../data/verified/scholarships-state-central-cohort2.json';

const hosts: Record<string, readonly string[]> = {
    Maharashtra: ['mahadbt.maharashtra.gov.in','mahadbt2.maharashtra.gov.in'],
    'West Bengal': ['svmcm.wb.gov.in'],
    Gujarat: ['mysy.guj.nic.in'],
    Kerala: ['www.kshec.kerala.gov.in','scholarship.kshec.kerala.gov.in'],
    Odisha: ['dhe.odisha.gov.in','scholarship.odisha.gov.in'],
    India: ['online-inspire.gov.in'],
    Telangana: ['telanganaepass.cgg.gov.in'],
    'Tamil Nadu': ['www.tnsocialwelfare.tn.gov.in','tnsocialwelfare.tn.gov.in','tils.tn.gov.in','stationeryprinting.tn.gov.in'],
};
type Status = 'current-portal' | 'historical' | 'unknown';
export const REGIONAL_REFERENCE_LABELS: Record<Status,string> = {
    'current-portal': 'Current portal reference · scheme terms not verified',
    historical: 'Historical notice · not a current application claim',
    unknown: 'Application cycle not verified',
};

export function regionalScholarshipUrl(value: unknown, region: string): string | null {
    if (typeof value !== 'string') return null;
    try {
        const url=new URL(value);
        return url.protocol==='https:' && !url.username && !url.password && !url.port
            && hosts[region]?.includes(url.hostname) ? url.href : null;
    } catch { return null; }
}
export function loadRegionalScholarshipReferences() {
    const seen=new Set<string>();
    const rows=manifest.schemes.flatMap(row=>{
        if(seen.has(row.slug)|| !Object.hasOwn(REGIONAL_REFERENCE_LABELS,row.cycleStatus) || !hosts[row.region])return [];
        const source=regionalScholarshipUrl(row.sourceUrl,row.region);
        if(!source)return [];
        seen.add(row.slug);
        const links = [...new Set([source,...row.sources.map(item=>regionalScholarshipUrl(item,row.region)).filter((item):item is string=>Boolean(item))])];
        const portal=regionalScholarshipUrl(row.portal,row.region);
        return [{slug:row.slug,name:row.name,provider:row.provider,region:row.region,cycle:row.cycle,
            cycleStatus:row.cycleStatus as Status,overview:row.overview,notice:row.notice,links,portal}];
    });
    return {reviewedOn:manifest.retrievedOn,rows};
}
