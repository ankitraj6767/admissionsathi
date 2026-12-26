import 'server-only';
import manifest from '../../data/verified/ugc-registry/manifest.json';
import colleges01 from '../../data/verified/ugc-registry/colleges-01.json';
import colleges02 from '../../data/verified/ugc-registry/colleges-02.json';
import colleges03 from '../../data/verified/ugc-registry/colleges-03.json';
import colleges04 from '../../data/verified/ugc-registry/colleges-04.json';
import colleges05 from '../../data/verified/ugc-registry/colleges-05.json';
import colleges06 from '../../data/verified/ugc-registry/colleges-06.json';
import colleges07 from '../../data/verified/ugc-registry/colleges-07.json';
import colleges08 from '../../data/verified/ugc-registry/colleges-08.json';
import colleges09 from '../../data/verified/ugc-registry/colleges-09.json';
import colleges10 from '../../data/verified/ugc-registry/colleges-10.json';
import universities01 from '../../data/verified/ugc-registry/universities-01.json';
import universities02 from '../../data/verified/ugc-registry/universities-02.json';
import universities03 from '../../data/verified/ugc-registry/universities-03.json';
import universities04 from '../../data/verified/ugc-registry/universities-04.json';
import universities05 from '../../data/verified/ugc-registry/universities-05.json';
import universities06 from '../../data/verified/ugc-registry/universities-06.json';
import universities07 from '../../data/verified/ugc-registry/universities-07.json';
import universities08 from '../../data/verified/ugc-registry/universities-08.json';
import universities09 from '../../data/verified/ugc-registry/universities-09.json';
const collegeParts: readonly unknown[][] = [colleges01, colleges02, colleges03, colleges04, colleges05, colleges06, colleges07, colleges08, colleges09, colleges10];
const universityParts: readonly unknown[][] = [universities01, universities02, universities03, universities04, universities05, universities06, universities07, universities08, universities09];

export const UGC_REGISTRY_SOURCE = Object.freeze(manifest);
export const UGC_REGISTRY_PAGE_SIZE = 24;
export type UgcRegistryKind = 'college' | 'university';
export type UgcCollegeRecord = {
    kind: 'college'; sourceId: string; sourceRow: string; name: string; affiliation: string;
    address: string; district: string; state: string; status: string; established: string;
    teachingUpTo: string; management: string; aid: string;
};
export type UgcUniversityRecord = {
    kind: 'university'; sourceId: string; sourceRow: string; name: string; address: string;
    pincode: string; state: string; status: string; universityType: string; websiteListed: string;
};
export type UgcRegistryRecord = UgcCollegeRecord | UgcUniversityRecord;

const strings = (input: unknown, length: number): string[] => {
    if (!Array.isArray(input) || input.length !== length || !input.every(value => typeof value === 'string' && value.length <= 240 && !/[\u0000-\u001f\u007f]/.test(value))) {
        throw new Error('Unexpected UGC source row');
    }
    return input;
};
function collegeRecord(input: unknown): UgcCollegeRecord {
    const [sourceRow,name,affiliation,address,district,state,status,established,teachingUpTo,management,aid] = strings(input,11);
    if (!/^[1-9]\d{0,4}$/.test(sourceRow) || !name || !affiliation || !address || !state || !['2(f)','2(f) & 12B'].includes(status)) throw new Error('Invalid UGC college identity');
    return {kind:'college',sourceId:'ugc-college-'+manifest.retrievedOn+'-'+sourceRow,sourceRow,name,affiliation,address,district,state,status,established,teachingUpTo,management,aid};
}
function universityRecord(input: unknown): UgcUniversityRecord {
    const [sourceRow,name,address,pincode,state,status,universityType,websiteListed] = strings(input,8);
    if (!/^[1-9]\d{0,4}$/.test(sourceRow) || !name || !address || !state || !status || !['Central','State','Private','Deemed to be Universities'].includes(universityType)) throw new Error('Invalid UGC university identity');
    return {kind:'university',sourceId:'ugc-university-'+sourceRow,sourceRow,name,address,pincode,state,status,universityType,websiteListed};
}
const fold = (value: string) => value.normalize('NFKC').toLocaleLowerCase('en-IN');
const indexed = (() => {
    const records: UgcRegistryRecord[] = [
        ...collegeParts.flatMap(part=>part.map(collegeRecord)),
        ...universityParts.flatMap(part=>part.map(universityRecord)),
    ];
    if (records.length !== manifest.selectedCounts.colleges + manifest.selectedCounts.universities || new Set(records.map(row=>row.sourceId)).size !== records.length) throw new Error('UGC snapshot identity count mismatch');
    records.sort((a,b)=>a.name.localeCompare(b.name,'en-IN')||a.state.localeCompare(b.state,'en-IN')||a.sourceId.localeCompare(b.sourceId));
    return records.map(row=>({row:Object.freeze(row),search:fold([row.name,row.state,row.address,row.kind==='college'?row.affiliation:row.universityType,row.kind==='college'?row.district:''].join(' '))}));
})();
export const ugcRegistryStates = Object.freeze([...new Set(indexed.map(v=>v.row.state))].sort((a,b)=>a.localeCompare(b,'en-IN')));

/** The registry stays on the server. Consumers receive only a bounded page. */
export type UgcRegistryQueryInput = { q?: string | string[]; kind?: string | string[]; state?: string | string[]; page?: string | string[] };
export type UgcRegistryQuery = {q:string;kind:'all'|UgcRegistryKind;state:string;page:number};
const first = (s:string|string[]|undefined) => typeof s === 'string' ? s : '';
export function normalizeUgcRegistryQuery(input:UgcRegistryQueryInput={}):UgcRegistryQuery {
    const q = first(input.q).trim().slice(0,80).replace(/[\u0000-\u001f\u007f]/g,'').trim();
    const kind = first(input.kind);
    const state = first(input.state);
    const page = first(input.page);
    return {q,kind:kind==='college'||kind==='university'?kind:'all',state:ugcRegistryStates.includes(state)?state:'',page:/^[1-9]\d{0,4}$/.test(page)?Number(page):1};
}
export function ugcRegistryPage(input:UgcRegistryQueryInput={}){
    const query=normalizeUgcRegistryQuery(input);
    const terms=fold(query.q).split(/\s+/).filter(Boolean).slice(0,8);
    const matches=indexed.filter(v=>(query.kind==='all'||v.row.kind===query.kind)&&(!query.state||v.row.state===query.state)&&terms.every(term=>v.search.includes(term)));
    const total=matches.length;
    const pages=Math.max(1,Math.ceil(total/UGC_REGISTRY_PAGE_SIZE));
    const page=Math.min(query.page,pages);
    return {query:{...query,page},total,pages,rows:matches.slice((page-1)*UGC_REGISTRY_PAGE_SIZE,page*UGC_REGISTRY_PAGE_SIZE).map(v=>v.row)};
}
export function ugcRegistryPageHref(query:UgcRegistryQuery,page:number){
    const params=new URLSearchParams();
    if(query.q)params.set('q',query.q);
    if(query.kind!=='all')params.set('kind',query.kind);
    if(query.state)params.set('state',query.state);
    if(page>1)params.set('page',String(page));
    const suffix=params.toString();
    return '/official-institution-catalogue'+(suffix?'?'+suffix:'');
}
/** A UGC-listed URL is not independently verified; only expose ordinary HTTPS links. */
export function safeUgcListedWebsite(raw:string):string|null {
    try {
        const u=new URL(raw);
        if (u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash||!/^([a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(u.hostname)||u.hostname.endsWith('.localhost')||u.hostname.endsWith('.local')) return null;
        return u.href;
    } catch {return null;}
}
/** Only server-side operator tooling can enumerate the exact snapshot. */
export function getUgcRegistrySourceRows():readonly Readonly<UgcRegistryRecord>[]{
    return indexed.map(v=>v.row);
}

const registryBySourceId = new Map(indexed.map(({row})=>[row.sourceId,row]));
const collegeIdPattern = new RegExp('^ugc-college-'+manifest.retrievedOn+'-[1-9]\\d{0,4}$');
const universityIdPattern = /^ugc-university-[1-9]\d{0,4}$/;
/** Resolve one exact source row only; do not guess from names, aliases or slugs. */
export function getUgcRegistrySourceRecord(kind: unknown, sourceId: unknown): Readonly<UgcRegistryRecord>|null {
    if (typeof sourceId !== 'string' || sourceId.length > 48) return null;
    if (kind === 'college' ? !collegeIdPattern.test(sourceId) : kind === 'university' ? !universityIdPattern.test(sourceId) : true) return null;
    const row = registryBySourceId.get(sourceId);
    return row && row.kind === kind ? row : null;
}

export function ugcRegistryDetailHref(row: Pick<UgcRegistryRecord,'kind'|'sourceId'>): string|null {
    return getUgcRegistrySourceRecord(row.kind,row.sourceId)
        ? '/official-institution-catalogue/'+row.kind+'/'+row.sourceId : null;
}
