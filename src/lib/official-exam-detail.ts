import 'server-only';
import {getOfficialExamCatalogueRecords,resolveRetiredOfficialExamSlug,OFFICIAL_EXAM_ROUTE,type OfficialExamRecord} from './official-exam-catalogue';

const exactRecords=new Map(getOfficialExamCatalogueRecords().map(row=>[row.slug,row]));
/** Only exact reviewed slugs and the single retired duplicate slug; no fuzzy aliases. */
export function getOfficialExamDetail(raw:unknown):OfficialExamRecord|undefined{
    if(typeof raw!=='string'||raw.length>120||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(raw))return undefined;
    return exactRecords.get(resolveRetiredOfficialExamSlug(raw));
}
export function officialExamDetailHref(raw:unknown):string|undefined{
    const row=getOfficialExamDetail(raw);
    return row?OFFICIAL_EXAM_ROUTE+'/'+row.slug:undefined;
}
