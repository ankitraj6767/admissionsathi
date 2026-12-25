import { z } from 'zod';
import manifest from '../../data/verified/institution-scholarship-sources-2.json';
import previous from '../../data/verified/institution-scholarship-sources-1.json';
import c1 from '../../data/verified/nirf-2025-cohort.json';
import c2 from '../../data/verified/nirf-2025-cohort-2.json';
import c3 from '../../data/verified/nirf-2025-cohort-3.json';
import c4 from '../../data/verified/nirf-2025-cohort-4.json';
import c5 from '../../data/verified/nirf-2025-cohort-5.json';
import type { matchReviewedProgrammeInstitution } from './programme-reference-fallback';

const catalogue=[...c1.institutions,...c2.institutions,...c3.institutions,...c4.institutions,...c5.institutions];
const approved:Record<string,string>={
    'IR-E-U-0564':'upes.ac.in','IR-E-U-0555':'geu.ac.in','IR-O-U-0190':'shooliniuniversity.com',
    'IR-E-U-0379':'lpu.in','IR-E-U-0747':'cuchd.in','IR-E-U-0490':'vit.ac.in','IR-E-U-0473':'srmist.edu.in',
    'IR-O-U-0056':'tezu.ernet.in','IR-O-U-0345':'mzu.edu.in','IR-L-U-0358':'nluo.ac.in','IR-L-N-18':'nalsar.ac.in',
    'IR-M-S-8937':'iimshillong.ac.in','IR-M-S-8918':'iimidr.ac.in','IR-E-U-0619':'nitm.ac.in','IR-E-U-0467':'nitt.edu',
};
const txt=(max:number)=>z.string().trim().min(1).max(max);
const rowSchema=z.object({
    sourceId:z.string().regex(/^IR-[A-Z]-[A-Z]+-\d+$/),institutionName:txt(220),
    sourceUrl:z.string().url(),sourceKind:txt(100),reviewNote:txt(450),cycleLabel:txt(100).optional(),
}).strict();
const schema=z.object({
    schemaVersion:z.literal(1),retrievedOn:z.literal('2026-12-26'),
    scope:z.literal('institution-issued reference routes only; not scholarship catalogue records, award claims or eligibility determinations'),
    rows:z.array(rowSchema).length(15),
}).strict().superRefine((data,ctx)=>{
    const seen=new Set(previous.rows.map(r=>r.sourceId));
    for(const row of data.rows) {
        const issue=(message:string)=>ctx.addIssue({code:'custom',message});
        const domain=Object.hasOwn(approved,row.sourceId)?approved[row.sourceId]:undefined;
        if(seen.has(row.sourceId))issue('Duplicate institution source identity');
        seen.add(row.sourceId);
        const expected=rowSchema.safeParse(manifest.rows.find(x=>x.sourceId===row.sourceId));
        if(!expected.success||JSON.stringify(expected.data)!==JSON.stringify(row))issue('Unreviewed issuer policy');
        const identities=catalogue.filter(x=>x.sourceId===row.sourceId&&x.name===row.institutionName);
        if(identities.length!==1)issue('Missing exact source catalogue identity');
        try{
            const u=new URL(row.sourceUrl);
            if(!domain||u.protocol!=='https:'||u.username||u.password||u.port||u.search||
                (u.hostname!==domain&&!u.hostname.endsWith('.'+domain)))issue('Unapproved institution aid policy URL');
        }catch{issue('Invalid issuer policy URL');}
    }
});
export type InstitutionScholarshipSourceCohort2=z.infer<typeof rowSchema>;
export function validateInstitutionScholarshipSourcesCohort2(input:unknown){return schema.parse(input);}
const reviewed=schema.safeParse(manifest);
export const institutionScholarshipSourcesCohort2ReviewedOn=reviewed.success?reviewed.data.retrievedOn:undefined;
type CollegeIdentity=Parameters<typeof matchReviewedProgrammeInstitution>[0];
function sameWebsite(actual:string|null|undefined,canonical:string) {
    if(!actual)return false;
    try{
        const a=new URL(actual),b=new URL(canonical);
        return [a,b].every(u=>u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash)
          &&a.hostname.replace(/^www\./,'')===b.hostname.replace(/^www\./,'')
          &&a.pathname.replace(/\/$/,'')===b.pathname.replace(/\/$/,'')&&a.search===b.search;
    }catch{return false;}
}
/** The evidence corpus includes institutions beyond programme references. Require
 * exact published source ID + ranking source, name, city, state and catalogue
 * website. No fuzzy campus match; no broad domain aliases or stored record edits. */
export function getInstitutionScholarshipSourcesCohort2(c:CollegeIdentity):InstitutionScholarshipSourceCohort2[] {
    if(!reviewed.success||!c._id||c.status!=='published'||c.isDeleted!==false||typeof c.dataSourceNote!=='string')return [];
    const note=c.dataSourceNote;
    const matches=reviewed.data.rows.filter(row=>{
        const i=catalogue.find(x=>x.sourceId===row.sourceId&&x.name===row.institutionName);
        if(!i||c.name!==i.name||c.cityName!==i.city||c.stateName!==i.state||!sameWebsite(c.contact?.website,i.website))return false;
        return [': ', ', '].some(delimiter=>{
            const marker='('+i.sourceId+')'+delimiter+i.rankingSource;
            const start=note.indexOf(marker);
            return start>=0&&/^(?:$|\s|[.;](?:\s|$))/.test(note.slice(start+marker.length));
        });
    });
    return matches.length===1?matches:[];
}
