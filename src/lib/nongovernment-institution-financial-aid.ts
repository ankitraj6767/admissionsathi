import manifest from '../../data/verified/nongovernment-institution-financial-aid-1.json';
import catalogue from '../../data/verified/official-nongovernment-institution-identities-1.json';
import { z } from 'zod';

const text=(n:number)=>z.string().trim().min(1).max(n);
const rowSchema=z.object({sourceId:z.string().regex(/^issuer-(private|deemed)-[a-z0-9-]+$/),institutionName:text(220),
    city:text(120),state:text(120),ownership:z.enum(['Private','Deemed']),officialWebsite:z.string().url(),
    sourceKind:text(100),cycleLabel:text(170),sourceUrl:z.string().url(),reviewNote:text(450)}).strict();
const dataset=z.object({schemaVersion:z.literal(1),retrievedOn:z.literal('2026-12-26'),scope:text(220),rows:z.array(rowSchema).length(15)}).strict();
type Row=z.infer<typeof rowSchema>;
type CollegeIdentity={_id:unknown;name:string;cityName?:string|null;stateName?:string|null;ownership?:string|null;status?:string;isDeleted?:boolean;
    contact?:{website?:string|null}|null;dataSourceNote?:string|null;scholarshipsHtml?:string|null};
function safeUrl(raw:string):URL|null{
    try {const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port?u:null;}catch{return null;}
}
function domain(u:URL) {return u.hostname.replace(/^www\./,'');}
function sameSite(a?:string|null,b?:string|null){
    if(!a||!b)return false;
    const x=safeUrl(a),y=safeUrl(b);
    return Boolean(x&&y&&!x.hash&&!y.hash&&domain(x)===domain(y)&&x.pathname.replace(/\/$/,'')===y.pathname.replace(/\/$/,'')&&x.search===y.search);
}
function issuerUrl(raw:string,base:string){
    const u=safeUrl(raw),b=safeUrl(base);
    return Boolean(u&&b&&(domain(u)===domain(b)||domain(u).endsWith('.'+domain(b))));
}
export function validateNongovernmentInstitutionFinancialAid(input:unknown){
    const data=dataset.parse(input),expected=dataset.parse(manifest);
    if(JSON.stringify(data)!==JSON.stringify(expected))throw new Error('Unreviewed institutional aid reference');
    const seen=new Set<string>();
    for(const row of data.rows){
        const ids=catalogue.institutions.filter(i=>i.sourceId===row.sourceId);
        if(ids.length!==1||seen.has(row.sourceId))throw new Error('Duplicate or unknown institutional identity');
        const id=ids[0]!;
        if(row.ownership!==id.ownership||row.institutionName!==id.name||row.city!==id.city||row.state!==id.state
            ||row.officialWebsite!==id.website||!issuerUrl(row.sourceUrl,id.website))throw new Error('Unreviewed issuer or ownership scope');
        seen.add(row.sourceId);
    }
    return data;
}
let reviewed:ReturnType<typeof validateNongovernmentInstitutionFinancialAid>|null=null;
try{reviewed=validateNongovernmentInstitutionFinancialAid(manifest);}catch{/* fail closed */}
export const nongovernmentInstitutionFinancialAidReviewedOn=reviewed?.retrievedOn;
/** Published, exact ownership and issuer identity. This is a source route only and
 * not a stored scholarship or fee; any existing editor scholarship content has priority. */
export function getNongovernmentInstitutionFinancialAid(college:CollegeIdentity):Row[]{
    if(!reviewed||!college._id||college.status!=='published'||college.isDeleted!==false||college.scholarshipsHtml?.trim())return [];
    const matches=reviewed.rows.filter(row=>{
        const ids=catalogue.institutions.filter(i=>i.sourceId===row.sourceId);
        if(ids.length!==1||college.ownership!==row.ownership||college.name!==row.institutionName
            ||college.cityName!==row.city||college.stateName!==row.state||!sameSite(college.contact?.website,row.officialWebsite))return false;
        const id=ids[0]!;
        return college.dataSourceNote==='Official institution identity ('+id.sourceId+'): '+id.governmentSource+'. Campus: '+id.locationSource+'. Rank and other metrics not verified.';
    });
    return matches.length===1?matches:[];
}
