import 'server-only';
import { z } from 'zod';
import manifest from '../../data/verified/institution-campus-photo-preview-4.json';
import cohort1 from '../../data/verified/nirf-2025-cohort.json';
import cohort2 from '../../data/verified/nirf-2025-cohort-2.json';
import cohort3 from '../../data/verified/nirf-2025-cohort-3.json';
import cohort4 from '../../data/verified/nirf-2025-cohort-4.json';
import cohort5 from '../../data/verified/nirf-2025-cohort-5.json';
import media1 from '../../data/verified/institution-media-references-1.json';
import media2 from '../../data/verified/institution-media-references-2.json';
import media3 from '../../data/verified/institution-media-references-3.json';
import { matchesReviewedInstitutionIdentity, rankedSourceMarker } from './reviewed-institution-identity';
import type { GalleryTile } from './media/public-gallery-media';

const text=(max:number)=>z.string().min(1).max(max);
const sourceId=z.string().regex(/^IR-[A-Z]-[A-Z]+-\d+$/);
const dateTime=z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/).refine(value=>Number.isFinite(Date.parse(value)));
const photoSchema=z.object({fileTitle:text(250),caption:text(220),author:text(220),license:z.literal('CC BY-SA 4.0'),
    licenseUrl:z.literal('https://creativecommons.org/licenses/by-sa/4.0/'),sourceUrl:z.string().url(),filePageId:z.number().int().positive(),
    filePageRevisionId:z.number().int().positive(),filePageRevisionTimestamp:dateTime,filePageRevisionUrl:z.string().url(),imageRevisionTimestamp:dateTime,
    originalSha1:z.string().regex(/^[a-f0-9]{40}$/),originalMime:z.literal('image/jpeg'),originalDimensions:z.object({width:z.number().int().positive().max(15000),height:z.number().int().positive().max(15000)}).strict(),
    sourceDateLabel:text(120),issuerProofUrl:z.string().url(),issuerProofScope:text(500),previewSourceUrl:z.string().url(),
    preview:z.object({path:z.string().regex(/^\/media\/verified-campus-cohort4\/ir-[a-z]-[a-z]+-\d+\.jpg$/),bytes:z.number().int().positive().max(220000),sha256:z.string().regex(/^[a-f0-9]{64}$/),width:z.literal(500),height:z.number().int().positive().max(1500)}).strict(),reviewedVisualNote:text(500)}).strict();
const rowSchema=z.object({sourceId,institutionName:text(220),city:text(100),state:text(100),ownership:text(40),officialWebsite:z.string().url(),rankingSource:z.string().url(),photoState:z.literal('local-preview'),photos:z.tuple([photoSchema])}).strict();
const identities=[...cohort1.institutions,...cohort2.institutions,...cohort3.institutions,...cohort4.institutions,...cohort5.institutions];
type ExistingPhoto={filePageId:number;fileTitle:string;preview:{sha256:string;path:string}};
const existingRows:readonly {sourceId:string;photos:readonly ExistingPhoto[]}[]=[...media1.rows,...media2.rows,...media3.rows];
const existingPhotoIds=new Set(existingRows.filter(row=>row.photos.length>0).map(row=>row.sourceId));
const existingPhotos=existingRows.flatMap(row=>row.photos);
const approvedIds=new Set(['IR-P-U-0391','IR-O-U-0496','IR-P-U-0078']);
function https(value:string){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port?u:null;}catch{return null;}}
const domain=(u:URL)=>u.hostname.replace(/^www\./,'');
function validPhoto(row:z.infer<typeof rowSchema>){
    const p=row.photos[0],src=https(p.sourceUrl),rev=https(p.filePageRevisionUrl),thumb=https(p.previewSourceUrl),issuer=https(p.issuerProofUrl),website=https(row.officialWebsite);
    const file=p.fileTitle.replace(/^File:/,'').replace(/ /g,'_');
    if(!src||!rev||!thumb||!issuer||!website||!/^File:.+\.jpe?g$/i.test(p.fileTitle)||src.hostname!=='commons.wikimedia.org'||src.search||src.hash||
       rev.hostname!=='commons.wikimedia.org'||rev.pathname!=='/w/index.php'||rev.hash||rev.searchParams.size!==2||rev.searchParams.get('title')!==`File:${file}`||rev.searchParams.get('oldid')!==String(p.filePageRevisionId)||
       thumb.hostname!=='thumb.wikimedia.org'||thumb.search||thumb.hash||!thumb.pathname.startsWith('/wikipedia/commons/thumb/')||
       (domain(issuer)!==domain(website)&&!domain(issuer).endsWith('.'+domain(website)))||issuer.search||(issuer.hash&&!(/\.pdf$/i.test(issuer.pathname)&&/^#page=[1-9]\d{0,3}$/.test(issuer.hash)))||
       p.preview.path!==`/media/verified-campus-cohort4/${row.sourceId.toLowerCase()}.jpg`||Math.abs(p.preview.height-p.originalDimensions.height*500/p.originalDimensions.width)>1)return false;
    try{const segments=decodeURIComponent(thumb.pathname).split('/');return decodeURIComponent(src.pathname)===`/wiki/File:${file}`&&segments.at(-2)===file&&segments.at(-1)===`500px-${file}`;}catch{return false;}
}
const schema=z.object({schemaVersion:z.literal(1),cohortId:z.literal('institution-campus-photo-preview-4'),reviewedOn:z.literal('2026-12-28'),baseReviewedIdentityCommit:z.literal('63d70ff97bb0b2973e60154f946c90c22f03407a'),scope:text(500),previewPolicy:text(500),rows:z.array(rowSchema).length(3),withheld:z.array(z.object({sourceId:z.literal('IR-E-U-0467'),fileTitle:z.literal('File:NITT-gate.JPG'),decision:z.literal('withheld'),reason:text(500)}).strict()).length(1)}).strict().superRefine((value,ctx)=>{
    const ids=new Set<string>(),files=new Set<number>(),paths=new Set<string>(),hashes=new Set<string>();
    for(const row of value.rows){
        const p=row.photos[0],matches=identities.filter(i=>i.sourceId===row.sourceId),i=matches[0],expected=manifest.rows.find(r=>r.sourceId===row.sourceId);
        if(!approvedIds.has(row.sourceId)||ids.has(row.sourceId)||existingPhotoIds.has(row.sourceId)||matches.length!==1||!i||i.name!==row.institutionName||i.city!==row.city||i.state!==row.state||i.ownership!==row.ownership||i.website!==row.officialWebsite||i.rankingSource!==row.rankingSource||!expected||JSON.stringify(row)!==JSON.stringify(expected))ctx.addIssue({code:'custom',message:'Unreviewed or duplicate exact campus identity/photo'});
        if(!validPhoto(row)||files.has(p.filePageId)||paths.has(p.preview.path)||hashes.has(p.preview.sha256)||existingPhotos.some(x=>x.filePageId===p.filePageId||x.fileTitle===p.fileTitle||x.preview.sha256===p.preview.sha256||x.preview.path===p.preview.path))ctx.addIssue({code:'custom',message:'Unsafe or duplicate licensed photo provenance'});
        ids.add(row.sourceId);files.add(p.filePageId);paths.add(p.preview.path);hashes.add(p.preview.sha256);
    }
});
export function validateLicensedCampusPhotoOverlays(value:unknown){return schema.parse(value);}
const reviewed=schema.safeParse(manifest);
export type LicensedCampusPhoto=z.infer<typeof photoSchema>;
export type LicensedCampusPhotoOverlay={photo:LicensedCampusPhoto;reviewedOn:string};
type Profile={_id:unknown;name:string;cityName?:string|null;stateName?:string|null;ownership?:string|null;status?:string;isDeleted?:boolean;contact?:{website?:string|null}|null;dataSourceNote?:string|null};
export function getLicensedCampusPhotoOverlay(profile:Profile):LicensedCampusPhotoOverlay|null{
    if(!reviewed.success||!profile._id||profile.status!=='published'||profile.isDeleted!==false)return null;
    const rows=reviewed.data.rows.filter(row=>matchesReviewedInstitutionIdentity(profile,{sourceId:row.sourceId,name:row.institutionName,city:row.city,state:row.state,website:row.officialWebsite,ownership:row.ownership},rankedSourceMarker(row.sourceId,row.rankingSource)));
    return rows.length===1?{photo:rows[0]!.photos[0],reviewedOn:reviewed.data.reviewedOn}:null;
}
/** Preserve editor content except an exact duplicate of the independently attributed source photo. */
export function withoutDuplicateLicensedPhoto(items:GalleryTile[],overlay:LicensedCampusPhotoOverlay|null):GalleryTile[]{
    // Reserved local previews may appear only through an exact attributed overlay, not an arbitrary editor attachment.
    const protectedPhotos=reviewed.success?reviewed.data.rows.map(row=>row.photos[0]):[];
    return items.filter(item=>{
        if(item.kind!=='image')return true;
        if(item.url.split('?')[0]!.startsWith('/media/verified-campus-cohort4/'))return false;
        if(!overlay)return true;
        for(const p of protectedPhotos){
            const thumb=new URL(p.previewSourceUrl),parts=decodeURIComponent(thumb.pathname).split('/'),sourceDir=parts.slice(0,-1).join('/'),file=parts.at(-2)!,originalPath=parts.slice(0,-2).filter((part,index)=>!(index===3&&part==='thumb')).join('/');
            if(item.url===p.sourceUrl||item.url===p.previewSourceUrl)return false;
            try{const u=new URL(item.url),path=decodeURIComponent(u.pathname);if(u.protocol!=='https:'||u.username||u.password||u.port)continue;
                if(u.hostname==='thumb.wikimedia.org'&&path.startsWith(sourceDir+'/')&&/^\d+px-/.test(path.slice(sourceDir.length+1))&&path.slice(sourceDir.length+1).replace(/^\d+px-/,'')===file)return false;
                if(u.hostname==='upload.wikimedia.org'&&path===originalPath+'/'+file)return false;
            }catch{/* preserve unrelated editor media */}
        }
        return true;
    });
}
