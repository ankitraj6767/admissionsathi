import 'server-only';
import {z} from 'zod';
import source from '../../data/verified/maharashtra-2025-26-health-admitted-cutoffs.json';
import {MAHARASHTRA_HEALTH_SOURCE_CELLS} from './maharashtra-health-source-cells';
import {MAHARASHTRA_HEALTH_SOURCE,MAHARASHTRA_HEALTH_PORTAL,MAHARASHTRA_HEALTH_COURSES,MAHARASHTRA_HEALTH_CATEGORIES} from './maharashtra-health-filters';
const positive=z.string().regex(/^[1-9]\d*$/);
const entry=z.object({id:z.string(),course:z.enum(MAHARASHTRA_HEALTH_COURSES),collegeCode:z.string().regex(/^\d+$/),collegeName:z.string().min(1),collegeType:z.literal('GOVERNMENT/AIDED COLLEGES'),category:z.enum(MAHARASHTRA_HEALTH_CATEGORIES),firstAirRaw:positive,lastAirRaw:positive,firstMarksRaw:positive,lastMarksRaw:positive,page:z.union([z.literal(1),z.literal(4),z.literal(6)]),sourceSerial:z.number().int().positive(),firstColumn:z.number().int().min(1).max(19),lastColumn:z.number().int().min(2).max(20)}).strict();
const schema=z.object({year:z.literal(2025),session:z.literal('2025-2026'),issuer:z.literal('State Common Entrance Test Cell, Maharashtra'),publishedOn:z.literal('2026-06-11'),reviewedOn:z.literal('2026-12-26'),source:z.literal(MAHARASHTRA_HEALTH_SOURCE),portal:z.literal(MAHARASHTRA_HEALTH_PORTAL),sourceSha256:z.literal('a75272ef1b6619fc9c41ee22311c609a9ff0d98f4425ad523a55410442a3a433'),metricA:z.literal('AIR Number'),metricM:z.literal('Marks Obtained'),boundaryF:z.literal('First'),boundaryL:z.literal('Last'),scope:z.literal('Selected M.B.B.S., B.D.S., B.A.M.S. GOVERNMENT/AIDED COLLEGES, ten paired F/L quota columns; no round stated'),records:z.array(entry).length(Object.keys(MAHARASHTRA_HEALTH_SOURCE_CELLS).length)}).strict();
export function parseMaharashtraHealthCutoffs(input:unknown){
 const d=schema.parse(input),seen=new Set<string>();
 for(const r of d.records){const expected=MAHARASHTRA_HEALTH_SOURCE_CELLS[r.id],actual=[r.course,r.collegeCode,r.collegeName,r.collegeType,r.category,r.firstAirRaw,r.lastAirRaw,r.firstMarksRaw,r.lastMarksRaw,r.page,r.sourceSerial,r.firstColumn,r.lastColumn];if(seen.has(r.id)||!expected||expected.some((v,i)=>v!==actual[i])||r.id!==[r.page,r.sourceSerial,r.category].join(':'))throw new Error('Unverified Maharashtra health historical source cell');seen.add(r.id);}
 return d;
}
export const maharashtraHealthData=parseMaharashtraHealthCutoffs(source);
