import 'server-only';
import manifest from '../../data/verified/ipu-law-round1-2026.json';

export const IPU_LAW_R1_PATH='/ipu-law-round1-historical-ranks';
export const ipuLawR1Evidence=manifest;
const codes=manifest.codes;
export function queryIpuLawR1Ranks(params:Record<string,string|string[]|undefined>){
    if(Object.keys(params).some(k=>k!=='category')) return null;
    const category=params.category??'OPNOHS';
    if(typeof category!=='string'||!codes.includes(category)) return null;
    const index=codes.indexOf(category);
    return {category,rows:manifest.rows.map(r=>({serial:r.serial,institute:r.institute,course:r.course,pair:r.pairs[index]}))};
}
