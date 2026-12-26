import 'server-only';
import {z} from 'zod';
import data from '../../data/verified/official-exam-edition-notices.json';
import {formatOfficialExamDate,getOfficialExamCatalogueRecords,type OfficialExamRecord,type OfficialExamEvent} from './official-exam-catalogue';

// A deliberately separate source-preview supplement; no change to the
// importer-reviewed identity or milestone counts, and no canonical writes.
const sourcePins={
    'uid-dat':{baseYear:2026,examYear:2027,kind:'newer-edition',sourceUrl:'https://uid.edu.in/admission/'},
    'cmi-entrance':{baseYear:2027,examYear:2027,kind:'date-precision',sourceUrl:'https://www.cmi.ac.in//admissions/'},
} as const;
const date=z.string().regex(/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}\+05:30)?$/);
const milestone=z.object({key:z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),event:z.string().min(1).max(200),date,endDate:date.optional(),tentative:z.boolean()}).strict();
const notice=z.object({
    slug:z.enum(['uid-dat','cmi-entrance']),baseYear:z.number().int(),examYear:z.number().int(),
    kind:z.enum(['newer-edition','date-precision']),sourceUrl:z.string().url(),sourceSha256:z.string().regex(/^[a-f0-9]{64}$/),
    summary:z.string().min(1).max(900),events:z.array(milestone).min(1).max(8),
}).strict();
const manifest=z.object({schemaVersion:z.literal(1),reviewedOn:z.string().date(),records:z.array(notice).length(2)}).strict();
export type OfficialExamEditionNotice=z.infer<typeof notice>&{reviewedOn:string};

export function readOfficialExamEditionNotices(input:unknown,base:readonly OfficialExamRecord[]=getOfficialExamCatalogueRecords()):readonly OfficialExamEditionNotice[]{
    const reviewed=manifest.parse(input);
    const seen=new Set<string>();
    return reviewed.records.map(row=>{
        const pin=sourcePins[row.slug],original=base.find(e=>e.slug===row.slug);
        if(seen.has(row.slug)||!original||original.examYear!==pin.baseYear||row.baseYear!==pin.baseYear||row.examYear!==pin.examYear||row.kind!==pin.kind||row.sourceUrl!==pin.sourceUrl)throw new Error('Unmatched source edition notice');
        seen.add(row.slug);
        const keys=new Set<string>();
        for(const e of row.events){
            if(keys.has(e.key)||e.date.slice(0,4)!==String(row.examYear)||(e.endDate&&e.endDate.slice(0,4)!==String(row.examYear)))throw new Error('Invalid source edition milestone');
            keys.add(e.key);
            formatOfficialExamDate(e.date);
            if(e.endDate){formatOfficialExamDate(e.endDate);if(e.endDate<e.date)throw new Error('Invalid source edition date range');}
            if(row.kind==='date-precision'){
                const old=original.events.find(v=>v.key===e.key);
                if(!old||old.date.length!==10||e.date.slice(0,10)!==old.date||e.date.length!==25||e.endDate!==old.endDate||e.tentative!==old.tentative||e.event!==old.event)throw new Error('Precision must refine the same existing event only');
            }
        }
        if(row.kind==='newer-edition'&&row.examYear<=original.examYear)throw new Error('New edition must be later');
        return {...row,reviewedOn:reviewed.reviewedOn};
    });
}
const records=readOfficialExamEditionNotices(data);
const bySlug=new Map(records.map(r=>[r.slug as string,r]));
export function getOfficialExamEditionNotice(slug:string):OfficialExamEditionNotice|undefined{return bySlug.get(slug);}
/** CMI refines the same event, not a second milestone. UID appears as a separate
 * later-edition panel; the original historical base is not silently relabelled. */
export function officialExamDisplayEvents(row:OfficialExamRecord):OfficialExamEvent[]{
    const followup=getOfficialExamEditionNotice(row.slug);
    if(!followup||followup.kind!=='date-precision'||row.examYear!==followup.baseYear)return row.events;
    return row.events.map(e=>{
        const revised=followup.events.find(v=>v.key===e.key);
        return revised?{...e,...revised,sourceUrl:followup.sourceUrl}:e;
    });
}
