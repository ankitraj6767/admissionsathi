import { RESOURCE_TYPES,type ResourceType } from '@/config/constants';

export const RESOURCE_FILTER_LABELS={q:'Search text',type:'Resource type',exam:'Linked exam',year:'Resource year',page:'Page number'} as const;
const keys=['q','type','exam','year','page'] as const;
export type ResourceFilterKey=typeof keys[number];
export type ResourceDirectoryParams=Partial<Record<ResourceFilterKey,string>>;
export interface ResourceDirectoryQuery {
    params:ResourceDirectoryParams;
    invalid:ResourceFilterKey[];
    keyword:string;
    type?:ResourceType;
    exam?:string;
    year?:number;
    page:number;
}
const validSlug=(value:string)=>/^[a-z0-9][a-z0-9-]{1,139}$/.test(value);

/** Recognized single-value filters only. Invalid or repeated values block the
 * listing read until corrected; never broaden an explicit selection. Unknown
 * URL baggage does not travel through the directory's generated links. */
export function normalizeResourceDirectory(input:unknown,fixedType?:ResourceType):ResourceDirectoryQuery {
    const params:ResourceDirectoryParams={};
    const invalid:ResourceFilterKey[]=[];
    const source=input&&typeof input==='object'?input as Record<string,unknown>:{};
    for(const key of keys){
        let raw:unknown;
        if(input instanceof URLSearchParams){
            const values=input.getAll(key);
            raw=values.length===1?values[0]:values.length?values:undefined;
        }else raw=source[key];
        if(raw===undefined)continue;
        if(typeof raw!=='string'||/[\u0000-\u001f\u007f]/.test(raw)){invalid.push(key);continue;}
        const value=raw.trim();
        if(!value)continue;
        switch(key){
            case 'q':
                if(value.length>80)invalid.push(key);else params.q=value;
                break;
            case 'type':
                if(!RESOURCE_TYPES.some(type=>type===value)||(fixedType!==undefined&&value!==fixedType))invalid.push(key);
                else if(fixedType===undefined)params.type=value;
                break;
            case 'exam':
                if(!validSlug(value))invalid.push(key);else params.exam=value;
                break;
            case 'year':
                if(!/^\d{4}$/.test(value)||Number(value)<1990||Number(value)>2100)invalid.push(key);
                else params.year=value;
                break;
            case 'page':
                if(!/^\d{1,5}$/.test(value)||Number(value)<1||Number(value)>10_000)invalid.push(key);
                else if(Number(value)>1)params.page=String(Number(value));
                break;
        }
    }
    return {params,invalid,keyword:params.q??'',type:fixedType??params.type as ResourceType|undefined,exam:params.exam,
        year:params.year?Number(params.year):undefined,page:params.page?Number(params.page):1};
}
