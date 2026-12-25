import manifest from '../../data/verified/nongovernment-campus-facilities-1.json';
import catalogue from '../../data/verified/official-nongovernment-institution-identities-1.json';

export type NongovernmentCampusFacilityEvidence = typeof manifest.institutions[number];
type Identity = {
    name: string; cityName?: string | null; stateName?: string | null;
    ownership?: string | null; status?: string; isDeleted?: boolean;
    contact?: {website?: string | null} | null; dataSourceNote?: string | null;
    facilities?: readonly string[] | null;
    hostelAvailable?: boolean | null;
    hostelFeeRange?: { min?: number | null; max?: number | null } | null;
};
const kinds = new Set(['library','residence','sports','health','accessibility','support','learning']);
function safeUrl(raw:string): URL | null {
    try {
        const u=new URL(raw);
        return u.protocol==='https:' && !u.username && !u.password && !u.port ? u : null;
    } catch { return null; }
}
function domain(u:URL) { return u.hostname.replace(/^www\./,''); }
function exactWebsite(a?:string | null,b?:string | null):boolean {
    if(!a || !b) return false;
    const x=safeUrl(a),y=safeUrl(b);
    return Boolean(x&&y&&!x.hash&&!y.hash&&domain(x)===domain(y)&&x.pathname.replace(/\/$/,'')===y.pathname.replace(/\/$/,'')&&x.search===y.search);
}
function issuerUrl(raw:string,base:string):boolean {
    const u=safeUrl(raw),b=safeUrl(base);
    return Boolean(u&&b&&(domain(u)===domain(b)||domain(u).endsWith('.'+domain(b))));
}

export function validateNongovernmentCampusFacilities(input:unknown):readonly NongovernmentCampusFacilityEvidence[] {
    if(JSON.stringify(input)!==JSON.stringify(manifest)) throw new Error('Unreviewed facility snapshot');
    if(manifest.schemaVersion!==1||manifest.reviewedOn!=='2026-12-26') throw new Error('Unknown facility source edition');
    const seen=new Set<string>();
    for(const row of manifest.institutions) {
        const ids=catalogue.institutions.filter(i=>i.sourceId===row.sourceId);
        if(ids.length!==1||seen.has(row.sourceId)) throw new Error('Duplicate or missing ownership-aware identity');
        const id=ids[0]!;
        if(!['Private','Deemed'].includes(row.ownership)||row.ownership!==id.ownership||row.institutionName!==id.name
            ||row.city!==id.city||row.state!==id.state||row.officialWebsite!==id.website||!row.campusScope.trim()||!row.items.length)
            throw new Error('Invalid ownership-aware campus scope');
        seen.add(row.sourceId);
        const items=new Set<string>();
        for(const item of row.items) {
            const key=item.kind+':'+item.title;
            if(items.has(key)||!kinds.has(item.kind)||!item.title.trim()||!item.detail.trim()||item.reviewedOn!==manifest.reviewedOn||!issuerUrl(item.sourceUrl,id.website))
                throw new Error('Unreviewed or outside-campus source');
            items.add(key);
        }
    }
    if(seen.size!==15||manifest.institutions.flatMap(i=>i.items).length!==15)
        throw new Error('Incomplete source manifest');
    return manifest.institutions;
}
let reviewed:readonly NongovernmentCampusFacilityEvidence[]=[];
try { reviewed=validateNongovernmentCampusFacilities(manifest); } catch { /* fail closed */ }
/** Source-only references, not stored facility/hostel facts; exact publication and ownership required. */
export function getNongovernmentCampusFacility(college:Identity):NongovernmentCampusFacilityEvidence|null {
    if(college.status!=='published'||college.isDeleted!==false||college.facilities?.some(f=>typeof f==='string'&&f.trim())) return null;
    const matches=reviewed.filter(row=>{
        const ids=catalogue.institutions.filter(i=>i.sourceId===row.sourceId);
        if(ids.length!==1||college.ownership!==row.ownership||college.name!==row.institutionName
            ||college.cityName!==row.city||college.stateName!==row.state||!exactWebsite(college.contact?.website,row.officialWebsite)) return false;
        const id=ids[0]!;
        return college.dataSourceNote==='Official institution identity ('+row.sourceId+'): '+id.governmentSource
            +'. Campus: '+id.locationSource+'. Rank and other metrics not verified.';
    });
    if(matches.length!==1) return null;
    const row=matches[0]!;
    // Existing schema defaults hostelAvailable to false, so false cannot
    // establish a verified absence. Positive or numerical evidence (zero too)
    // blocks conflicting descriptive residence reference.
    const hostel=college.hostelAvailable===true||[college.hostelFeeRange?.min,college.hostelFeeRange?.max]
        .some(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0);
    const items=hostel?row.items.filter(i=>i.kind!=='residence'):row.items;
    return items.length?{...row,items}:null;
}
