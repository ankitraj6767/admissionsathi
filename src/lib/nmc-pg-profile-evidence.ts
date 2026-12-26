import 'server-only';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import raw from '../../data/verified/nmc-pg-profile-evidence-2026-27.json';
import { NMC_PG_ROUTE } from './nmc-pg-source';
const text=(n:number)=>z.string().min(1).max(n);
const schema=z.object({
    schemaVersion:z.literal(1),sourcePdfSha256:z.literal('2c6365c0166506a2b50f2a0ed7572986d8baa479e1a70276455370fd202003be'),asOf:z.literal('2026-11-06'),
    profiles:z.array(z.object({
        identity:z.object({sourceId:text(90),sourceInstitutionIndex:z.number().int().min(0).max(753),code:text(40),name:text(250),city:text(100),state:text(100),
            website:z.string().url(),ownership:text(60),exactSourceMarker:text(1000)}).strict(),
        sourceInstitution:text(400),rows:z.array(z.object({serial:z.number().int().min(1).max(10476),page:z.number().int().min(8).max(231),programme:text(200),
            type:z.enum(['Diploma','Broad Speciality']),seats:z.number().int().min(1).max(78)}).strict()).min(11).max(27),
    }).strict()).length(5),
}).strict();
const digest='4a8f3ef517618d58d5617b9738535bb4a4b6c6854aeafe060e35c50469979619';
export function validateNmcPgProfileEvidence(value:unknown){
    const m=schema.parse(value);
    if(createHash('sha256').update(JSON.stringify(m)).digest('hex')!==digest)throw new Error('Reviewed NMC profile snapshot differs');
    if(m.profiles.reduce((sum,p)=>sum+p.rows.length,0)!==105||new Set(m.profiles.map(p=>p.identity.code)).size!==5)throw new Error('NMC profile coverage differs');
    return m;
}
const reviewed=validateNmcPgProfileEvidence(raw);
type College={_id:unknown;name:string;cityName?:string|null;stateName?:string|null;status?:string;isDeleted?:boolean;ownership?:string|null;
    contact?:{website?:string|null}|null;dataSourceNote?:string|null};
export function matchNmcPgProgrammes(college:College){
    if(!college._id||college.status!=='published'||college.isDeleted!==false||typeof college.dataSourceNote!=='string')return null;
    const matches=reviewed.profiles.filter(({identity:p})=>college.name===p.name&&college.cityName===p.city&&college.stateName===p.state&&
        college.contact?.website===p.website&&college.ownership===p.ownership&&college.dataSourceNote!.includes(p.exactSourceMarker));
    if(matches.length!==1)return null;
    const {identity:p,sourceInstitution,rows}=matches[0];
    return {code:p.code,sourceInstitution,rows:rows.map(r=>({...r,collegeCode:p.code})),
        explorer:NMC_PG_ROUTE+'?'+new URLSearchParams({code:p.code})};
}
