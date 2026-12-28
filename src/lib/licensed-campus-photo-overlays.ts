import 'server-only';
import { z } from 'zod';
import manifest from '../../data/verified/institution-campus-photo-preview-4.json';
import manifest5 from '../../data/verified/institution-campus-photo-preview-5.json';
import manifest6 from '../../data/verified/institution-campus-photo-preview-6.json';
import manifest7 from '../../data/verified/institution-campus-photo-preview-7.json';
import manifest8 from '../../data/verified/institution-campus-photo-preview-8.json';
import manifest9 from '../../data/verified/institution-campus-photo-preview-9.json';
import manifest10 from '../../data/verified/institution-campus-photo-preview-10.json';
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
type SourcePhotoRow=Omit<z.infer<typeof rowSchema>,'photos'>&{photos:[Omit<z.infer<typeof photoSchema>,'license'|'licenseUrl'>&{license:string;licenseUrl:string}]};
function validPhoto(row:SourcePhotoRow,cohort:4|5|6|7|8|9|10=4){
    const p=row.photos[0],src=https(p.sourceUrl),rev=https(p.filePageRevisionUrl),thumb=https(p.previewSourceUrl),issuer=https(p.issuerProofUrl),website=https(row.officialWebsite);
    const file=p.fileTitle.replace(/^File:/,'').replace(/ /g,'_');
    if(!src||!rev||!thumb||!issuer||!website||!/^File:.+\.jpe?g$/i.test(p.fileTitle)||src.hostname!=='commons.wikimedia.org'||src.search||src.hash||
       rev.hostname!=='commons.wikimedia.org'||rev.pathname!=='/w/index.php'||rev.hash||rev.searchParams.size!==2||rev.searchParams.get('title')!==`File:${file}`||rev.searchParams.get('oldid')!==String(p.filePageRevisionId)||
       thumb.hostname!=='thumb.wikimedia.org'||thumb.search||thumb.hash||!thumb.pathname.startsWith('/wikipedia/commons/thumb/')||
       (domain(issuer)!==domain(website)&&!domain(issuer).endsWith('.'+domain(website)))||issuer.search||(issuer.hash&&!(/\.pdf$/i.test(issuer.pathname)&&/^#page=[1-9]\d{0,3}$/.test(issuer.hash)))||
       p.preview.path!==`/media/verified-campus-cohort${cohort}/${row.sourceId.toLowerCase()}.jpg`||Math.abs(p.preview.height-p.originalDimensions.height*500/p.originalDimensions.width)>1)return false;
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
// The second cohort uses only these two exact paths and the same CC BY-SA 4.0 schema.
const photo5Schema=photoSchema.extend({preview:photoSchema.shape.preview.extend({path:z.enum([
    '/media/verified-campus-cohort5/ir-o-u-0500.jpg','/media/verified-campus-cohort5/ir-o-u-0027.jpg',
])})});
const row5Schema=rowSchema.extend({photos:z.tuple([photo5Schema])});
const approved5Ids=new Set(['IR-O-U-0500','IR-O-U-0027']);
const schema5=z.object({schemaVersion:z.literal(1),cohortId:z.literal('institution-campus-photo-preview-5'),reviewedOn:z.literal('2026-12-28'),
    baseReviewedIdentityCommit:z.literal('b109e533f06c157e870aa79a51f343394151de50'),scope:text(500),previewPolicy:text(500),
    rows:z.array(row5Schema).length(2),withheld:z.tuple([
        z.object({sourceId:z.literal('IR-E-U-0467'),fileTitle:z.literal('File:Old library at NIT Trichy.jpg'),decision:z.literal('withheld'),reason:text(500)}).strict(),
        z.object({sourceId:z.literal('IR-O-U-0439'),fileTitle:z.literal('File:College of Engineering, Guindy red building.JPG'),decision:z.literal('withheld'),reason:text(500)}).strict(),
    ])}).strict().superRefine((value,ctx)=>{
    if(!reviewed.success){ctx.addIssue({code:'custom',message:'Prior approved photo cohort unavailable'});return;}
    const previous=[...existingPhotos,...reviewed.data.rows.map(row=>row.photos[0])];
    const ids=new Set<string>(),files=new Set<number>(),paths=new Set<string>(),hashes=new Set<string>();
    for(const row of value.rows){
        const p=row.photos[0],matches=identities.filter(i=>i.sourceId===row.sourceId),i=matches[0],expected=manifest5.rows.find(r=>r.sourceId===row.sourceId);
        if(!approved5Ids.has(row.sourceId)||ids.has(row.sourceId)||existingPhotoIds.has(row.sourceId)||reviewed.data.rows.some(r=>r.sourceId===row.sourceId)||matches.length!==1||!i||
            i.name!==row.institutionName||i.city!==row.city||i.state!==row.state||i.ownership!==row.ownership||i.website!==row.officialWebsite||i.rankingSource!==row.rankingSource||
            !expected||JSON.stringify(row)!==JSON.stringify(expected))ctx.addIssue({code:'custom',message:'Unreviewed or duplicate exact cohort 5 identity/photo'});
        if(!validPhoto(row,5)||files.has(p.filePageId)||paths.has(p.preview.path)||hashes.has(p.preview.sha256)||
            previous.some(x=>x.filePageId===p.filePageId||x.fileTitle===p.fileTitle||x.preview.sha256===p.preview.sha256||x.preview.path===p.preview.path))ctx.addIssue({code:'custom',message:'Unsafe or duplicate cohort 5 photo provenance'});
        ids.add(row.sourceId);files.add(p.filePageId);paths.add(p.preview.path);hashes.add(p.preview.sha256);
    }
});
export function validateLicensedCampusPhotoOverlaysCohort5(value:unknown){return schema5.parse(value);}
const reviewed5=schema5.safeParse(manifest5);
// Exact independent cohort6 paths; previous cohorts must remain validated.
const photo6Schema=photoSchema.extend({preview:photoSchema.shape.preview.extend({path:z.enum([
    '/media/verified-campus-cohort6/ir-e-u-0273.jpg','/media/verified-campus-cohort6/ir-e-u-0064.jpg',
    '/media/verified-campus-cohort6/ir-e-u-0577.jpg','/media/verified-campus-cohort6/ir-o-u-0323.jpg',
])})});
const row6Schema=rowSchema.extend({photos:z.tuple([photo6Schema])});
const approved6Ids=new Set(['IR-E-U-0273','IR-E-U-0064','IR-E-U-0577','IR-O-U-0323']);
const schema6=z.object({schemaVersion:z.literal(1),cohortId:z.literal('institution-campus-photo-preview-6'),reviewedOn:z.literal('2026-12-28'),
    baseReviewedIdentityCommit:z.literal('6e0fe761019073804c9c06b95cb0258c17697524'),scope:text(500),previewPolicy:text(500),
    rows:z.array(row6Schema).length(4)}).strict().superRefine((value,ctx)=>{
    if(!reviewed.success||!reviewed5.success){ctx.addIssue({code:'custom',message:'Prior approved photo cohort unavailable'});return;}
    const previousRows=[...reviewed.data.rows,...reviewed5.data.rows];
    const previous=[...existingPhotos,...previousRows.map(row=>row.photos[0])];
    const ids=new Set<string>(),files=new Set<number>(),paths=new Set<string>(),hashes=new Set<string>();
    for(const row of value.rows){
        const p=row.photos[0],matches=identities.filter(i=>i.sourceId===row.sourceId),i=matches[0],expected=manifest6.rows.find(r=>r.sourceId===row.sourceId);
        if(!approved6Ids.has(row.sourceId)||ids.has(row.sourceId)||existingPhotoIds.has(row.sourceId)||previousRows.some(r=>r.sourceId===row.sourceId)||matches.length!==1||!i||
            i.name!==row.institutionName||i.city!==row.city||i.state!==row.state||i.ownership!==row.ownership||i.website!==row.officialWebsite||i.rankingSource!==row.rankingSource||
            !expected||JSON.stringify(row)!==JSON.stringify(expected))ctx.addIssue({code:'custom',message:'Unreviewed or duplicate exact cohort 6 identity/photo'});
        if(!validPhoto(row,6)||files.has(p.filePageId)||paths.has(p.preview.path)||hashes.has(p.preview.sha256)||
            previous.some(x=>x.filePageId===p.filePageId||x.fileTitle===p.fileTitle||x.preview.sha256===p.preview.sha256||x.preview.path===p.preview.path))ctx.addIssue({code:'custom',message:'Unsafe or duplicate cohort 6 photo provenance'});
        ids.add(row.sourceId);files.add(p.filePageId);paths.add(p.preview.path);hashes.add(p.preview.sha256);
    }
});
export function validateLicensedCampusPhotoOverlaysCohort6(value:unknown){return schema6.parse(value);}
const reviewed6=schema6.safeParse(manifest6);
// The sole CC0 exception is one exact reviewed public-domain dedication in cohort7.
// Earlier cohorts retain their original CC BY-SA 4.0 schema.
const photo7Schema=photoSchema.extend({
    license:z.enum(['CC BY-SA 4.0','CC0 1.0']),
    licenseUrl:z.enum(['https://creativecommons.org/licenses/by-sa/4.0/','https://creativecommons.org/publicdomain/zero/1.0/']),
    preview:photoSchema.shape.preview.extend({path:z.enum([
        '/media/verified-campus-cohort7/ir-g-u-0381.jpg','/media/verified-campus-cohort7/ir-g-u-0485.jpg',
        '/media/verified-campus-cohort7/ir-o-u-0052.jpg','/media/verified-campus-cohort7/ir-o-u-0056.jpg',
    ])})
});
const row7Schema=rowSchema.extend({photos:z.tuple([photo7Schema])});
const approved7Ids=new Set(['IR-G-U-0381','IR-G-U-0485','IR-O-U-0052','IR-O-U-0056']);
const schema7=z.object({schemaVersion:z.literal(1),cohortId:z.literal('institution-campus-photo-preview-7'),reviewedOn:z.literal('2026-12-28'),
    baseReviewedIdentityCommit:z.literal('b6bba6a52472f1a9abe1cba1baaada23e4b0adc4'),scope:text(500),previewPolicy:text(500),
    rows:z.array(row7Schema).length(4)}).strict().superRefine((value,ctx)=>{
    if(!reviewed.success||!reviewed5.success||!reviewed6.success){ctx.addIssue({code:'custom',message:'Prior approved photo cohort unavailable'});return;}
    const previousRows=[...reviewed.data.rows,...reviewed5.data.rows,...reviewed6.data.rows];
    const previous=[...existingPhotos,...previousRows.map(row=>row.photos[0])];
    const ids=new Set<string>(),files=new Set<number>(),paths=new Set<string>(),hashes=new Set<string>();
    for(const row of value.rows){
        const p=row.photos[0],matches=identities.filter(i=>i.sourceId===row.sourceId),i=matches[0],expected=manifest7.rows.find(r=>r.sourceId===row.sourceId);
        const cc0=row.sourceId==='IR-G-U-0485';
        const allowedLicense=cc0?p.license==='CC0 1.0'&&p.licenseUrl==='https://creativecommons.org/publicdomain/zero/1.0/':p.license==='CC BY-SA 4.0'&&p.licenseUrl==='https://creativecommons.org/licenses/by-sa/4.0/';
        if(!allowedLicense||!approved7Ids.has(row.sourceId)||ids.has(row.sourceId)||existingPhotoIds.has(row.sourceId)||previousRows.some(r=>r.sourceId===row.sourceId)||matches.length!==1||!i||
            i.name!==row.institutionName||i.city!==row.city||i.state!==row.state||i.ownership!==row.ownership||i.website!==row.officialWebsite||i.rankingSource!==row.rankingSource||
            !expected||JSON.stringify(row)!==JSON.stringify(expected))ctx.addIssue({code:'custom',message:'Unreviewed or duplicate exact cohort 7 identity/photo/license'});
        if(!validPhoto(row,7)||files.has(p.filePageId)||paths.has(p.preview.path)||hashes.has(p.preview.sha256)||
            previous.some(x=>x.filePageId===p.filePageId||x.fileTitle===p.fileTitle||x.preview.sha256===p.preview.sha256||x.preview.path===p.preview.path))ctx.addIssue({code:'custom',message:'Unsafe or duplicate cohort 7 photo provenance'});
        ids.add(row.sourceId);files.add(p.filePageId);paths.add(p.preview.path);hashes.add(p.preview.sha256);
    }
});
export function validateLicensedCampusPhotoOverlaysCohort7(value:unknown){return schema7.parse(value);}
const reviewed7=schema7.safeParse(manifest7);
// Exact independent cohort8 paths; previous cohorts must remain validated.
const photo8Schema=photoSchema.extend({preview:photoSchema.shape.preview.extend({path:z.enum([
    '/media/verified-campus-cohort8/ir-e-u-0184.jpg',
    '/media/verified-campus-cohort8/ir-e-u-0410.jpg',
    '/media/verified-campus-cohort8/ir-m-s-8904.jpg',
    '/media/verified-campus-cohort8/ir-o-u-0190.jpg',
])})});
const row8Schema=rowSchema.extend({photos:z.tuple([photo8Schema])});
const approved8Ids=new Set(['IR-E-U-0184','IR-E-U-0410','IR-M-S-8904','IR-O-U-0190']);
const schema8=z.object({schemaVersion:z.literal(1),cohortId:z.literal('institution-campus-photo-preview-8'),reviewedOn:z.literal('2026-12-28'),
    baseReviewedIdentityCommit:z.literal('b6bba6a52472f1a9abe1cba1baaada23e4b0adc4'),scope:text(500),previewPolicy:text(500),
    rows:z.array(row8Schema).length(4)}).strict().superRefine((value,ctx)=>{
    if(!reviewed.success||!reviewed5.success||!reviewed6.success||!reviewed7.success){ctx.addIssue({code:'custom',message:'Prior approved photo cohort unavailable'});return;}
    const previousRows=[...reviewed.data.rows,...reviewed5.data.rows,...reviewed6.data.rows,...reviewed7.data.rows];
    const previous=[...existingPhotos,...previousRows.map(row=>row.photos[0])];
    const ids=new Set<string>(),files=new Set<number>(),paths=new Set<string>(),hashes=new Set<string>();
    for(const row of value.rows){
        const p=row.photos[0],matches=identities.filter(i=>i.sourceId===row.sourceId),i=matches[0],expected=manifest8.rows.find(r=>r.sourceId===row.sourceId);
        if(!approved8Ids.has(row.sourceId)||ids.has(row.sourceId)||existingPhotoIds.has(row.sourceId)||previousRows.some(r=>r.sourceId===row.sourceId)||matches.length!==1||!i||
            i.name!==row.institutionName||i.city!==row.city||i.state!==row.state||i.ownership!==row.ownership||i.website!==row.officialWebsite||i.rankingSource!==row.rankingSource||
            !expected||JSON.stringify(row)!==JSON.stringify(expected))ctx.addIssue({code:'custom',message:'Unreviewed or duplicate exact cohort 8 identity/photo'});
        if(!validPhoto(row,8)||files.has(p.filePageId)||paths.has(p.preview.path)||hashes.has(p.preview.sha256)||
            previous.some(x=>x.filePageId===p.filePageId||x.fileTitle===p.fileTitle||x.preview.sha256===p.preview.sha256||x.preview.path===p.preview.path))ctx.addIssue({code:'custom',message:'Unsafe or duplicate cohort 8 photo provenance'});
        ids.add(row.sourceId);files.add(p.filePageId);paths.add(p.preview.path);hashes.add(p.preview.sha256);
    }
});
export function validateLicensedCampusPhotoOverlaysCohort8(value:unknown){return schema8.parse(value);}
const reviewed8=schema8.safeParse(manifest8);

// Exact independent cohort9 CC BY-SA 4.0 paths; previous cohorts retained.
const photo9Schema=photoSchema.extend({preview:photoSchema.shape.preview.extend({path:z.enum([
    '/media/verified-campus-cohort9/ir-p-u-0051.jpg',
    '/media/verified-campus-cohort9/ir-c-c-43921.jpg',
])})});
const row9Schema=rowSchema.extend({photos:z.tuple([photo9Schema])});
const approved9Ids=new Set(['IR-P-U-0051','IR-C-C-43921']);
const schema9=z.object({schemaVersion:z.literal(1),cohortId:z.literal('institution-campus-photo-preview-9'),reviewedOn:z.literal('2026-12-28'),
    baseReviewedIdentityCommit:z.literal('b6bba6a52472f1a9abe1cba1baaada23e4b0adc4'),scope:text(500),previewPolicy:text(500),
    rows:z.array(row9Schema).length(2)}).strict().superRefine((value,ctx)=>{
    if(!reviewed.success||!reviewed5.success||!reviewed6.success||!reviewed7.success||!reviewed8.success){ctx.addIssue({code:'custom',message:'Prior approved photo cohort unavailable'});return;}
    const previousRows=[...reviewed.data.rows,...reviewed5.data.rows,...reviewed6.data.rows,...reviewed7.data.rows,...reviewed8.data.rows];
    const previous=[...existingPhotos,...previousRows.map(row=>row.photos[0])];
    const ids=new Set<string>(),files=new Set<number>(),paths=new Set<string>(),hashes=new Set<string>();
    for(const row of value.rows){
        const p=row.photos[0],matches=identities.filter(i=>i.sourceId===row.sourceId),i=matches[0],expected=manifest9.rows.find(r=>r.sourceId===row.sourceId);
        if(!approved9Ids.has(row.sourceId)||ids.has(row.sourceId)||existingPhotoIds.has(row.sourceId)||previousRows.some(r=>r.sourceId===row.sourceId)||matches.length!==1||!i||
            i.name!==row.institutionName||i.city!==row.city||i.state!==row.state||i.ownership!==row.ownership||i.website!==row.officialWebsite||i.rankingSource!==row.rankingSource||
            !expected||JSON.stringify(row)!==JSON.stringify(expected))ctx.addIssue({code:'custom',message:'Unreviewed or duplicate exact cohort 9 identity/photo'});
        if(!validPhoto(row,9)||files.has(p.filePageId)||paths.has(p.preview.path)||hashes.has(p.preview.sha256)||
            previous.some(x=>x.filePageId===p.filePageId||x.fileTitle===p.fileTitle||x.preview.sha256===p.preview.sha256||x.preview.path===p.preview.path))ctx.addIssue({code:'custom',message:'Unsafe or duplicate cohort 9 photo provenance'});
        ids.add(row.sourceId);files.add(p.filePageId);paths.add(p.preview.path);hashes.add(p.preview.sha256);
    }
});
export function validateLicensedCampusPhotoOverlaysCohort9(value:unknown){return schema9.parse(value);}
const reviewed9=schema9.safeParse(manifest9);

// One exact department-specific cohort10 CC BY-SA 4.0 path.
const photo10Schema=photoSchema.extend({preview:photoSchema.shape.preview.extend({path:z.literal('/media/verified-campus-cohort10/ir-o-u-0196.jpg')})});
const row10Schema=rowSchema.extend({photos:z.tuple([photo10Schema])});
const schema10=z.object({schemaVersion:z.literal(1),cohortId:z.literal('institution-campus-photo-preview-10'),reviewedOn:z.literal('2026-12-28'),
    baseReviewedIdentityCommit:z.literal('b6bba6a52472f1a9abe1cba1baaada23e4b0adc4'),scope:text(500),previewPolicy:text(500),
    rows:z.array(row10Schema).length(1)}).strict().superRefine((value,ctx)=>{
    if(!reviewed.success||!reviewed5.success||!reviewed6.success||!reviewed7.success||!reviewed8.success||!reviewed9.success){ctx.addIssue({code:'custom',message:'Prior approved photo cohort unavailable'});return;}
    const previousRows=[...reviewed.data.rows,...reviewed5.data.rows,...reviewed6.data.rows,...reviewed7.data.rows,...reviewed8.data.rows,...reviewed9.data.rows];
    const previous=[...existingPhotos,...previousRows.map(row=>row.photos[0])];
    const row=value.rows[0]!,p=row.photos[0],matches=identities.filter(i=>i.sourceId===row.sourceId),i=matches[0],expected=manifest10.rows[0]!;
    if(row.sourceId!=='IR-O-U-0196'||existingPhotoIds.has(row.sourceId)||previousRows.some(r=>r.sourceId===row.sourceId)||matches.length!==1||!i||
        i.name!==row.institutionName||i.city!==row.city||i.state!==row.state||i.ownership!==row.ownership||i.website!==row.officialWebsite||i.rankingSource!==row.rankingSource||
        JSON.stringify(row)!==JSON.stringify(expected))ctx.addIssue({code:'custom',message:'Unreviewed or duplicate exact cohort 10 identity/photo'});
    if(!validPhoto(row,10)||previous.some(x=>x.filePageId===p.filePageId||x.fileTitle===p.fileTitle||x.preview.sha256===p.preview.sha256||x.preview.path===p.preview.path))ctx.addIssue({code:'custom',message:'Unsafe or duplicate cohort 10 photo provenance'});
});
export function validateLicensedCampusPhotoOverlaysCohort10(value:unknown){return schema10.parse(value);}
const reviewed10=schema10.safeParse(manifest10);

export type LicensedCampusPhoto=z.infer<typeof photoSchema>|z.infer<typeof photo7Schema>;
export type LicensedCampusPhotoOverlay={photo:LicensedCampusPhoto;reviewedOn:string};
type Profile={_id:unknown;name:string;cityName?:string|null;stateName?:string|null;ownership?:string|null;status?:string;isDeleted?:boolean;contact?:{website?:string|null}|null;dataSourceNote?:string|null};
export function getLicensedCampusPhotoOverlay(profile:Profile):LicensedCampusPhotoOverlay|null{
    if(!profile._id||profile.status!=='published'||profile.isDeleted!==false)return null;
    const groups=[...(reviewed.success?[reviewed.data]:[]),...(reviewed5.success?[reviewed5.data]:[]),...(reviewed6.success?[reviewed6.data]:[]),...(reviewed7.success?[reviewed7.data]:[]),...(reviewed8.success?[reviewed8.data]:[]),...(reviewed9.success?[reviewed9.data]:[]),...(reviewed10.success?[reviewed10.data]:[])];
    const rows=groups.flatMap(group=>group.rows.map(row=>({row,reviewedOn:group.reviewedOn}))).filter(({row})=>matchesReviewedInstitutionIdentity(profile,{sourceId:row.sourceId,name:row.institutionName,city:row.city,state:row.state,website:row.officialWebsite,ownership:row.ownership},rankedSourceMarker(row.sourceId,row.rankingSource)));
    return rows.length===1?{photo:rows[0]!.row.photos[0],reviewedOn:rows[0]!.reviewedOn}:null;
}
/** Preserve editor content except an exact duplicate of the independently attributed source photo. */
export function withoutDuplicateLicensedPhoto(items:GalleryTile[],overlay:LicensedCampusPhotoOverlay|null):GalleryTile[]{
    // Reserved local previews may appear only through an exact attributed overlay, not an arbitrary editor attachment.
    const protectedPhotos=[...(reviewed.success?reviewed.data.rows.map(row=>row.photos[0]):[]),...(reviewed5.success?reviewed5.data.rows.map(row=>row.photos[0]):[]),...(reviewed6.success?reviewed6.data.rows.map(row=>row.photos[0]):[]),...(reviewed7.success?reviewed7.data.rows.map(row=>row.photos[0]):[]),...(reviewed8.success?reviewed8.data.rows.map(row=>row.photos[0]):[]),...(reviewed9.success?reviewed9.data.rows.map(row=>row.photos[0]):[]),...(reviewed10.success?reviewed10.data.rows.map(row=>row.photos[0]):[])];
    return items.filter(item=>{
        if(item.kind!=='image')return true;
        if(/^\/media\/verified-campus-cohort(?:[456789]|10)\//.test(item.url.split('?')[0]!))return false;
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
