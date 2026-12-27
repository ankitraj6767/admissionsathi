import 'server-only';
import {createHash} from 'node:crypto';
import raw from '../../data/verified/dental-medical-ranked-programme-reference-r70.json';
import n2 from '../../data/verified/nirf-2025-cohort-2.json';
import n3 from '../../data/verified/nirf-2025-cohort-3.json';
import {matchesReviewedInstitutionIdentity,rankedSourceMarker} from './reviewed-institution-identity';

const digest='085cc77e6495b859b0bfca3ea9fd394f0b25789c3fe7a8ccf519a40b76ebf8a2';
type Snapshot=typeof raw;
type College={_id?:unknown;slug?:unknown;name:string;cityName?:string|null;stateName?:string|null;ownership?:string|null;status?:string;isDeleted?:boolean;contact?:{website?:string|null}|null;dataSourceNote?:string|null};
export function validateDentalMedicalProgrammeReference(input:unknown):Snapshot{
    const serialized=JSON.stringify(input);
    if(!serialized||createHash('sha256').update(serialized).digest('hex')!==digest)throw Error('Reviewed dental/medical programme snapshot differs');
    for(const {identity:i,programmes} of raw.institutions){
        const identity=[...n2.institutions,...n3.institutions].filter(x=>x.sourceId===i.sourceId);
        if(identity.length!==1||!Object.entries(i).every(([k,v])=>identity[0][k as keyof typeof identity[0]]===v))throw Error('Reviewed dental/medical campus identity differs');
        const titles=new Set<string>();
        for(const p of programmes){
            if(titles.has(p.title)||!p.sources.length)throw Error('Invalid programme scope');
            titles.add(p.title);
            for(const s of p.sources){
                const u=new URL(s.url),host=new URL(i.website).hostname;
                // Only two exact university-level Yenepoya documents name the constituent dental college.
                const yenepoyaDocument=i.sourceId==='IR-N-C-8528'&&[
                    'https://yenepoya.edu.in/img/pdf/MBBS%20%26%20BDS%20-%202026--27%20Notification.pdf',
                    'https://yenepoya.edu.in/img/pdf/PG%20Dental--%28MDS%29%202026-2027%20Notification.pdf',
                ].includes(s.url);
                const reviewedRishikeshList=i.sourceId==='IR-D-U-0691'&&s.url==='https://aiimsrishikesh.edu.in/a1_1/?page_id=8183';
                if(u.protocol!=='https:'||u.username||u.password||u.hash||(u.search&&!reviewedRishikeshList)||(u.hostname!==host&&!yenepoyaDocument))throw Error('Invalid source URL');
                if(s.method==='issuer_bytes'){
                    if(typeof s.sha256!=='string'||! /^[a-f0-9]{64}$/.test(s.sha256))throw Error('Missing source byte pin');
                }else if(s.method!=='issuer_html_text_review'||!reviewedRishikeshList||s.sha256!==null||s.pages.length)throw Error('Unreviewed source access exception');
                if(i.sourceId==='IR-N-C-19320'&&!u.pathname.startsWith('/absmids/'))throw Error('ABSMIDS campus scope changed');
            }
        }
    }
    return raw;
}
let reviewed:Snapshot|null=null;
try{reviewed=validateDentalMedicalProgrammeReference(raw);}catch{/* fail closed */}
export function matchDentalMedicalProgrammeReference(college:College,activeProgrammeCount:number|null){
    if(!reviewed||activeProgrammeCount!==0||!college._id||college.status!=='published'||college.isDeleted!==false)return null;
    const matches=reviewed.institutions.filter(({identity:i,profileSlug})=>college.slug===profileSlug&&matchesReviewedInstitutionIdentity(college,i,rankedSourceMarker(i.sourceId,i.rankingSource)));
    return matches.length===1?matches[0]:null;
}
