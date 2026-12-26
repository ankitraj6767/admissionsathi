import { EXAM_RESOURCE_EXAMS, EXAM_RESOURCE_KINDS, type ExamResourceExam, type ExamResourceKind, type ExamResourceEdition } from '@/config/official-exam-resources';

export type OfficialResourceSelection={exam:ExamResourceExam|'';kind:ExamResourceKind|'';edition:ExamResourceEdition|''};
export const EMPTY_OFFICIAL_RESOURCE_SELECTION:OfficialResourceSelection={exam:'',kind:'',edition:''};
const prefix='#source-filters?';

function selection(input:{exam?:unknown;kind?:unknown;edition?:unknown}):OfficialResourceSelection {
    const exam=typeof input.exam==='string'&&Object.hasOwn(EXAM_RESOURCE_EXAMS,input.exam)?input.exam as ExamResourceExam:'';
    const kind=typeof input.kind==='string'&&Object.hasOwn(EXAM_RESOURCE_KINDS,input.kind)?input.kind as ExamResourceKind:'';
    const edition=input.edition==='2027'||input.edition==='historical'?input.edition:'';
    return {exam,kind,edition};
}
export function officialResourceSelectionHash(input:{exam?:unknown;kind?:unknown;edition?:unknown}):string {
    const selected=selection(input),params=new URLSearchParams();
    for(const key of ['exam','kind','edition'] as const)if(selected[key])params.set(key,selected[key]);
    return params.size?prefix+params.toString():'';
}
export function officialExamResourceHref(input:{exam?:unknown;kind?:unknown;edition?:unknown}={}):string {
    return '/official-exam-resources'+officialResourceSelectionHash(input);
}
export function parseOfficialResourceSelection(hash:string):{filters:OfficialResourceSelection;invalid:boolean} {
    if(!hash.startsWith(prefix))return {filters:EMPTY_OFFICIAL_RESOURCE_SELECTION,invalid:false};
    if(hash.length>250)return {filters:EMPTY_OFFICIAL_RESOURCE_SELECTION,invalid:true};
    const params=new URLSearchParams(hash.slice(prefix.length));
    const raw={exam:params.get('exam')??'',kind:params.get('kind')??'',edition:params.get('edition')??''};
    const filters=selection(raw);
    const invalid=[...params.keys()].some(key=>!['exam','kind','edition'].includes(key)||params.getAll(key).length!==1)
        || (['exam','kind','edition'] as const).some(key=>raw[key]!==filters[key]);
    return {filters,invalid};
}
