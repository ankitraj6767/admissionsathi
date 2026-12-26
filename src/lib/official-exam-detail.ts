import 'server-only';
import {getOfficialExamCatalogueRecords,OFFICIAL_EXAM_ROUTE,type OfficialExamRecord} from './official-exam-catalogue';

const exactRecords=new Map(getOfficialExamCatalogueRecords().map(row=>[row.slug,row]));
/** No aliases, guesses, case-folding, or user-provided source URLs. */
export function getOfficialExamDetail(raw:unknown):OfficialExamRecord|undefined{
    if(typeof raw!=='string'||raw.length>120||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(raw))return undefined;
    return exactRecords.get(raw);
}
export function officialExamDetailHref(raw:unknown):string|undefined{
    const row=getOfficialExamDetail(raw);
    return row?OFFICIAL_EXAM_ROUTE+'/'+row.slug:undefined;
}
