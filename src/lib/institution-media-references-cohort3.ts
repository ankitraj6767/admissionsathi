import 'server-only';
import { z } from 'zod';
import type { InstitutionMediaReference } from './institution-media-references';
import manifest from '../../data/verified/institution-media-references-3.json';
import cohort1 from '../../data/verified/institution-media-references-1.json';
import cohort2 from '../../data/verified/institution-media-references-2.json';
import cohort4 from '../../data/verified/nirf-2025-cohort-4.json';
import cohort5 from '../../data/verified/nirf-2025-cohort-5.json';

const priorIds = new Set([...cohort1.rows,...cohort2.rows].map(row=>row.sourceId));
const identityRows = [...cohort4.institutions,...cohort5.institutions];
const text=(max:number)=>z.string().min(1).max(max);
const mediaSchema=z.object({
    kind:z.enum(['photo-gallery','virtual-tour','video-tour','official-video-link']),
    title:text(220),sourceUrl:z.string().url(),sourceNote:text(500),issuerProofUrl:z.string().url().optional(),
}).strict();
const rowSchema=z.object({
    sourceId:z.string().regex(/^IR-[A-Z]-[A-Z]+-\d+$/),institutionName:text(220),
    city:text(100),state:text(100),ownership:text(40),officialWebsite:z.string().url(),rankingSource:z.string().url(),
    photoState:z.literal('not-available'),missingPhotoNote:text(300),photos:z.array(z.never()).length(0),
    media:z.array(mediaSchema).min(1).max(4),
}).strict();
type Row=z.infer<typeof rowSchema>;
const exactPublicGalleryQueries=new Set([
    'https://www.cusb.ac.in/index.php?option=com_phocagallery&view=category&id=2&Itemid=586',
    'https://nluassam.ac.in/g-index.php?id=lib2',
    'https://bckv.edu.in/index.php/en/photo-gallery-en?deptId=1',
    'https://niftem.ac.in/gallery?tab=campus',
    'https://niftem.ac.in/gallery?tab=events',
]);
function httpsUrl(value:string){
    if(/[\\\u0000-\u001f\u007f]/.test(value))return null;
    try{
        const u=new URL(value);
        return u.protocol==='https:'&&!u.username&&!u.password&&!u.port?u:null;
    }catch{return null;}
}
function officialUrl(value:string,row:Row){
    const u=httpsUrl(value),domain=httpsUrl(row.officialWebsite)?.hostname.replace(/^www\./,'');
    return !!u&&!!domain&&(u.hostname===domain||u.hostname.endsWith('.'+domain))
        &&!u.hash&&(!u.search||exactPublicGalleryQueries.has(value))
        &&! /\.(?:pdf|jpe?g|png|webp|avif|gif|svg|mp4|webm|mp3|wav)$/i.test(u.pathname);
}
function sameWebsite(a:string|null|undefined,b:string){
    if(!a)return false;
    const x=httpsUrl(a),y=httpsUrl(b);
    return !!x&&!!y&&!x.hash&&!y.hash
        &&x.hostname.replace(/^www\./,'')===y.hostname.replace(/^www\./,'')
        &&x.pathname.replace(/\/$/,'')===y.pathname.replace(/\/$/,'')&&x.search===y.search;
}
const schema=z.object({
    schemaVersion:z.literal(1),cohortId:z.literal('institution-media-3-source-only'),
    retrievedOn:z.literal('2026-12-26'),
    scope:z.literal('official institution campus and event media references only; not evidence of current facilities or availability'),
    previewPolicy:z.literal('Source links only: no copied photographs, thumbnails, video, audio or embedded players. No independent licensed photo preview verified for display in this cohort.'),
    rows:z.array(rowSchema).length(30),
}).strict().superRefine((data,ctx)=>{
    const ids=new Set<string>(),sources=new Set<string>();
    for(const row of data.rows){
        const issue=(message:string)=>ctx.addIssue({code:'custom',message});
        const identity=identityRows.find(r=>r.sourceId===row.sourceId);
        const expected=rowSchema.safeParse(manifest.rows.find(r=>r.sourceId===row.sourceId));
        if(!identity||identity.name!==row.institutionName||identity.city!==row.city||identity.state!==row.state
            ||identity.ownership!==row.ownership||identity.website!==row.officialWebsite||identity.rankingSource!==row.rankingSource)
            issue('Unreviewed institution identity');
        if(!expected.success||JSON.stringify(expected.data)!==JSON.stringify(row))issue('Unreviewed media link');
        if(ids.has(row.sourceId)||priorIds.has(row.sourceId))issue('Duplicate institution across media cohorts');
        ids.add(row.sourceId);
        for(const link of row.media){
            if(sources.has(link.sourceUrl))issue('Duplicate source link');
            sources.add(link.sourceUrl);
            if(link.kind==='official-video-link'){
                // Exact public watch URL linked from the institution's own
                // reviewed page. No provider network request or embed here.
                if(!/^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}$/.test(link.sourceUrl)||!link.issuerProofUrl
                    ||!officialUrl(link.issuerProofUrl,row)||!row.media.some(m=>m.kind!=='official-video-link'&&m.sourceUrl===link.issuerProofUrl))issue('Unproved video source');
            }else if(link.issuerProofUrl||!officialUrl(link.sourceUrl,row))issue('Unapproved institution source');
        }
    }
});

export function validateInstitutionMediaReferencesCohort3(value:unknown){return schema.parse(value);}
const reviewed=schema.safeParse(manifest);
export const institutionMediaCohort3ReviewedOn=reviewed.success?reviewed.data.retrievedOn:null;

type CollegeIdentity={_id:unknown;name:string;cityName?:string|null;stateName?:string|null;ownership?:string|null;
    status?:string;isDeleted?:boolean;contact?:{website?:string|null}|null;dataSourceNote?:string|null};

/** Viewer-independent source-only links, never a database/media write. The
 * reviewed NIRF identity and official ranking-source marker must both match
 * the currently published profile. No guessed programme/campus facts. */
export function getInstitutionMediaReferencesCohort3(college:CollegeIdentity):InstitutionMediaReference|null {
    if(!reviewed.success||!college._id||college.status!=='published'||college.isDeleted!==false
        ||typeof college.dataSourceNote!=='string'||/demonstration data|illustrative samples?|synthetic data|development sample|demo data/i.test(college.dataSourceNote))return null;
    const note=college.dataSourceNote;
    const matches=reviewed.data.rows.filter(row=>{
        if(college.name!==row.institutionName||college.cityName!==row.city||college.stateName!==row.state
            ||college.ownership!==row.ownership||!sameWebsite(college.contact?.website,row.officialWebsite))return false;
        return [': ', ', '].some(delimiter=>{
            const marker='('+row.sourceId+')'+delimiter+row.rankingSource;
            const start=note.indexOf(marker);
            return start>=0&&/^(?:$|\s|[.;](?:\s|$))/.test(note.slice(start+marker.length));
        });
    });
    return matches.length===1?matches[0]!:null;
}
