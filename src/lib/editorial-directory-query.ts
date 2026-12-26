import { TRENDING_CATEGORIES } from '@/config/constants';

export const EDITORIAL_FILTER_LABELS={q:'Search text',category:'Topic',tag:'Tag',sort:'Sort order',page:'Page number'} as const;
type EditorialFilterKey=keyof typeof EDITORIAL_FILTER_LABELS;
export type EditorialDirectoryParams=Partial<Record<EditorialFilterKey,string>>;
export type EditorialArea='article'|'news';

export interface EditorialDirectoryQuery {
    params:EditorialDirectoryParams;
    invalid:EditorialFilterKey[];
    page:number;
}
const articleKeys:EditorialFilterKey[]=['q','category','tag','sort','page'];
const newsKeys:EditorialFilterKey[]=['q','category','page'];

/** Exact single-value editorial filters. Article categories/tags are editor
 * text, not a guessed enum. News categories and sort have actual enums.
 * Repeated/malformed recognized values are explicitly invalid; unrelated
 * URL keys never travel with a generated directory link. */
export function normalizeEditorialDirectory(input:unknown,area:EditorialArea):EditorialDirectoryQuery{
    const params:EditorialDirectoryParams={};
    const invalid:EditorialFilterKey[]=[];
    const source=input&&typeof input==='object'?input as Record<string,unknown>:{};
    for(const key of area==='article'?articleKeys:newsKeys){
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
            case 'category':
                if(value.length>80||(area==='news'&&!TRENDING_CATEGORIES.some(item=>item===value)))invalid.push(key);
                else params.category=value;
                break;
            case 'tag':
                if(value.length>140)invalid.push(key);else params.tag=value;
                break;
            case 'sort':
                if(value!=='latest'&&value!=='popular')invalid.push(key);
                else if(value!=='latest')params.sort=value;
                break;
            case 'page':
                if(!/^\d{1,5}$/.test(value)||Number(value)<1||Number(value)>10_000)invalid.push(key);
                else if(Number(value)>1)params.page=String(Number(value));
                break;
        }
    }
    return {params,invalid,page:params.page?Number(params.page):1};
}
