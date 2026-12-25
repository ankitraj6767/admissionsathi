import { z } from 'zod';
import supplementalMapping from '../../data/verified/josaa-2026-round5-cohort-2-mapping.json';

import 'server-only';
import {createHash} from 'node:crypto';
import {JOSAA_RESULT_URL,JOSAA_ARCHIVE_URL,JOSAA_SEAT_TYPES,JOSAA_GENDER_POOLS} from './josaa-cutoff-filters';
import {JOSAA_ROUND5_COHORT3_SOURCE_CELLS} from './josaa-round5-cohort3-source-cells';
export * from './josaa-cutoff-filters';
const rankLists = ['Common Rank List', 'Category rank', 'PwD category rank', 'Preparatory Rank List'] as const;
const rankRaw = z.string().regex(/^[1-9]\d*P?$/);
const sourceIds = ['IR-E-U-0306', 'IR-E-I-1074', 'IR-E-I-1075', 'IR-E-U-0456'] as const;
const supplementalIds = ['IR-E-U-0184','IR-E-U-0273','IR-E-U-0573','IR-E-U-0013','IR-E-U-0395','IR-E-U-0064','IR-E-U-0560','IR-E-U-0205','IR-E-U-0701','IR-E-U-0053'] as const;
const allSourceIds = [...sourceIds, ...supplementalIds] as const;
const institutionNames = {
    'IR-E-U-0306': 'Indian Institute of Technology Bombay',
    'IR-E-I-1074': 'Indian Institute of Technology Delhi',
    'IR-E-I-1075': 'Indian Institute of Technology Kanpur',
    'IR-E-U-0456': 'Indian Institute of Technology Madras',
} as const;
const domainById = {
    'IR-E-U-0306': 'iitb.ac.in', 'IR-E-I-1074': 'iitd.ac.in',
    'IR-E-I-1075': 'iitk.ac.in', 'IR-E-U-0456': 'iitm.ac.in',
} as const;
const programLabels = [
    'Computer Science and Engineering (4 Years, Bachelor of Technology)',
    'Electrical Engineering (4 Years, Bachelor of Technology)',
    'Mechanical Engineering (4 Years, Bachelor of Technology)',
    'Aerospace Engineering (4 Years, Bachelor of Technology)',
] as const;

const rowSchema = z.object({
    sourceId: z.enum(allSourceIds), institutionName: z.string(), city: z.string(), state: z.string(),
    reportedInstituteName: z.string().optional(),
    programmeName: z.string(), programmeSourceUrl: z.string().url(),
    reportedAcademicProgramName: z.enum(programLabels), year: z.literal(2026), round: z.literal(5),
    quota: z.literal('AI'), seatType: z.enum(JOSAA_SEAT_TYPES),
    category: z.enum(['OPEN', 'EWS', 'OBC-NCL', 'SC', 'ST']), isPwDSeat: z.boolean(),
    genderPool: z.enum(JOSAA_GENDER_POOLS),
    openingRankRaw: rankRaw, closingRankRaw: rankRaw,
    openingRankList: z.enum(rankLists), closingRankList: z.enum(rankLists),
    openingRank: z.number().int().positive().optional(), closingRank: z.number().int().positive().optional(),
    sourceTableRow:z.number().int().min(1).max(3380).optional(),
    sourceUrl: z.literal(JOSAA_RESULT_URL), retrievedOn: z.enum(['2026-12-25','2026-12-26']),
}).strict();

export type JosaaCutoffRow = z.infer<typeof rowSchema>;
export type JosaaRankList = (typeof rankLists)[number];

function rankListFor(row: JosaaCutoffRow): JosaaRankList {
    return row.isPwDSeat ? 'PwD category rank' : row.seatType === 'OPEN' ? 'Common Rank List' : 'Category rank';
}
function rankBoundaryMatches(raw: string, numeric: number | undefined, list: JosaaRankList, ordinary: JosaaRankList): boolean {
    if (raw.endsWith('P')) return numeric === undefined && list === 'Preparatory Rank List';
    return numeric === Number(raw) && list === ordinary;
}
function rowIdentity(row: JosaaCutoffRow): string {
    return [row.sourceId, row.reportedAcademicProgramName, row.year, row.round, row.quota, row.seatType, row.genderPool].join('|');
}
export function validateJosaaCohort(input: unknown): JosaaCutoffRow[] {
    const parsed = z.object({
        schemaVersion: z.literal(1), purpose: z.string(),
        source: z.object({
            issuer: z.literal('Joint Seat Allocation Authority (JoSAA), hosted by NIC'),
            archiveUrl: z.literal(JOSAA_ARCHIVE_URL), url: z.literal(JOSAA_RESULT_URL),
            academicCycle: z.literal('2026-27'), retrievedOn: z.literal('2026-12-25'),
            filters: z.object({
                round: z.literal(5), instituteType: z.literal('Indian Institute of Technology'),
                instituteName: z.literal('ALL'), academicProgram: z.literal('ALL'), seatTypeCategory: z.literal('ALL'),
            }).strict(),
            sourceTableDataRowCount: z.literal(3380), extractedDataRowCount: z.literal(160),
            sourceColumnLabels: z.array(z.string()).length(7),
        }).strict(),
        notes: z.array(z.string()), rows: z.array(rowSchema.extend({sourceId:z.enum(sourceIds), reportedInstituteName:z.never().optional(), sourceTableRow:z.never().optional(), retrievedOn:z.literal('2026-12-25')})).length(160),
    }).strict().parse(input);
    const ids = new Set<string>();
    const programmes = new Set<string>();
    let preparatory = 0;
    for (const row of parsed.rows) {
        const host = new URL(row.programmeSourceUrl), domain = domainById[row.sourceId];
        if (row.institutionName !== institutionNames[row.sourceId] || host.protocol !== 'https:' ||
            host.username || host.password || host.port || (host.hostname !== domain && !host.hostname.endsWith('.' + domain))) {
            throw new Error('Institution source identity mismatch');
        }
        if (row.seatType !== row.category + (row.isPwDSeat ? ' (PwD)' : '')) throw new Error('Seat type/category mismatch');
        const ordinary = rankListFor(row);
        if (!rankBoundaryMatches(row.openingRankRaw, row.openingRank, row.openingRankList, ordinary) ||
            !rankBoundaryMatches(row.closingRankRaw, row.closingRank, row.closingRankList, ordinary)) {
            throw new Error('Raw rank, numeric rank or rank list disagree');
        }
        if (row.openingRankList === 'Preparatory Rank List' || row.closingRankList === 'Preparatory Rank List') preparatory++;
        else if (row.openingRank! > row.closingRank!) throw new Error('Opening rank exceeds closing rank');
        const key = rowIdentity(row);
        if (ids.has(key)) throw new Error('Duplicate JoSAA seat-pool row');
        ids.add(key);
        programmes.add([row.sourceId, row.reportedAcademicProgramName].join('|'));
    }
    if (programmes.size !== 11 || preparatory !== 5) throw new Error('Verified focused cohort is incomplete');
    return parsed.rows;
}

/** Independent supplemental extraction, verified against exact official CSE programme and institution source. */
export function validateJosaaSupplement(input: unknown): JosaaCutoffRow[] {
    const parsed = z.object({
        schemaVersion: z.literal(1), purpose: z.string(),
        source: z.object({
            issuer:z.literal('Joint Seat Allocation Authority (JoSAA), hosted by NIC'),
            archiveUrl:z.literal(JOSAA_ARCHIVE_URL), url:z.literal(JOSAA_RESULT_URL),
            academicCycle:z.literal('2026-27'), retrievedOn:z.literal('2026-12-26'),
            filters:z.object({
                round:z.literal(5), instituteType:z.literal('Indian Institute of Technology'),
                instituteName:z.literal('ALL'), academicProgram:z.literal(programLabels[0]), seatTypeCategory:z.literal('ALL'),
            }).strict(),
            sourceTableDataRowCount:z.literal(311), extractedDataRowCount:z.literal(141),
            sourceColumnLabels:z.tuple([z.literal('Institute'),z.literal('Academic Program Name'),z.literal('Quota'),z.literal('Seat Type'),z.literal('Gender'),z.literal('Opening Rank'),z.literal('Closing Rank')]),
        }).strict(),
        notes:z.array(z.string()),
        rows:z.array(rowSchema.extend({
            sourceId:z.enum(supplementalIds), reportedInstituteName:z.string().min(1), sourceTableRow:z.never().optional(),
            retrievedOn:z.literal('2026-12-26'), reportedAcademicProgramName:z.literal(programLabels[0]),
        })).length(141),
    }).strict().parse(input);
    const ids = new Set<string>(), programmes = new Set<string>();
    let preparatory = 0;
    for (const row of parsed.rows) {
        const mapping = supplementalMapping.institutions.filter(m=>m.sourceId===row.sourceId);
        if (mapping.length!==1 || ['institutionName','city','state','reportedInstituteName','programmeName','programmeSourceUrl','reportedAcademicProgramName'].some(key =>
            row[key as keyof typeof row]!==mapping[0][key as keyof typeof mapping[0]])) throw new Error('Exact supplemental institution/programme identity mismatch');
        if (row.seatType !== row.category + (row.isPwDSeat ? ' (PwD)' : '')) throw new Error('Seat type/category mismatch');
        const ordinary = rankListFor(row);
        if (!rankBoundaryMatches(row.openingRankRaw, row.openingRank, row.openingRankList, ordinary) ||
            !rankBoundaryMatches(row.closingRankRaw, row.closingRank, row.closingRankList, ordinary)) throw new Error('Raw rank, numeric rank or rank list disagree');
        if (row.openingRankList==='Preparatory Rank List' || row.closingRankList==='Preparatory Rank List') preparatory++;
        else if (row.openingRank!>row.closingRank!) throw new Error('Opening rank exceeds closing rank');
        const key=rowIdentity(row);
        if(ids.has(key))throw new Error('Duplicate JoSAA seat-pool row');
        ids.add(key);programmes.add(row.sourceId+'|'+row.reportedAcademicProgramName);
    }
    if(programmes.size!==10||preparatory!==8)throw new Error('Verified supplemental cohort is incomplete');
    return parsed.rows;
}

/** Preserve both independently reviewed source scopes. No existing rank row is replaced. */
export function combineJosaaCohorts(primary: unknown, supplemental: unknown): JosaaCutoffRow[] {
    const rows=[...validateJosaaCohort(primary), ...validateJosaaSupplement(supplemental)];
    if(new Set(rows.map(rowIdentity)).size!==rows.length)throw new Error('Duplicate cross-cohort seat-pool row');
    return rows;
}


const expansionPrograms=[programLabels[1],programLabels[2]] as const;
const previousRowsSha256='a1ad312c0a4f93cf33b19e6c19a9b02c8cdda23e46f93c2f4c5fccc4b6658082';
function officialCells(row:JosaaCutoffRow){return [row.reportedInstituteName??row.institutionName,row.reportedAcademicProgramName,row.quota,row.seatType,row.genderPool,row.openingRankRaw,row.closingRankRaw];}
export function validateJosaaExpansion(input:unknown,previous:readonly JosaaCutoffRow[]):JosaaCutoffRow[]{
    if(previous.length!==301||createHash('sha256').update(JSON.stringify(previous.map(officialCells)),'utf8').digest('hex')!==previousRowsSha256)throw new Error('Prior 301 JoSAA source rows differ from reviewed official table');
    const parsed=z.object({
        schemaVersion:z.literal(1),purpose:z.string(),
        source:z.object({issuer:z.literal('Joint Seat Allocation Authority (JoSAA), hosted by NIC'),archiveUrl:z.literal(JOSAA_ARCHIVE_URL),url:z.literal(JOSAA_RESULT_URL),academicCycle:z.literal('2026-27'),retrievedOn:z.literal('2026-12-26'),round:z.literal(5),instituteType:z.literal('Indian Institute of Technology'),sourceTableDataRowCount:z.literal(3380),extractedDataRowCount:z.literal(240),sourceColumnLabels:z.tuple([z.literal('Institute'),z.literal('Academic Program Name'),z.literal('Quota'),z.literal('Seat Type'),z.literal('Gender'),z.literal('Opening Rank'),z.literal('Closing Rank')]),tableSha256:z.literal('0d5f42f9a6e582e5093d3cbd3644b52bc070ce42c5f0f840d86f2eec0670b0d5'),previousRowsSha256:z.literal(previousRowsSha256),programmes:z.tuple([z.literal(expansionPrograms[0]),z.literal(expansionPrograms[1])])}).strict(),
        rows:z.array(rowSchema.extend({reportedInstituteName:z.string().min(1),reportedAcademicProgramName:z.enum(expansionPrograms),programmeSourceUrl:z.literal(JOSAA_RESULT_URL),retrievedOn:z.literal('2026-12-26'),sourceTableRow:z.number().int().min(1).max(3380)})).length(240)
    }).strict().parse(input);
    const seen=new Set(previous.map(rowIdentity)),seenSourceRows=new Set<number>(),identities=new Map(previous.map(r=>[r.sourceId,r]));
    for(const row of parsed.rows){
        const old=identities.get(row.sourceId),pin=JOSAA_ROUND5_COHORT3_SOURCE_CELLS[String(row.sourceTableRow)],actual=officialCells(row);
        if(!old||row.institutionName!==old.institutionName||row.city!==old.city||row.state!==old.state||row.reportedInstituteName!==(old.reportedInstituteName??old.institutionName)||row.programmeName!==row.reportedAcademicProgramName||!pin||pin.some((x,i)=>x!==actual[i])||seenSourceRows.has(row.sourceTableRow)||seen.has(rowIdentity(row)))throw new Error('Unverified or duplicate supplemental JoSAA source row');
        if(row.seatType!==row.category+(row.isPwDSeat?' (PwD)':''))throw new Error('Seat type/category mismatch');
        const ordinary=rankListFor(row);
        if(!rankBoundaryMatches(row.openingRankRaw,row.openingRank,row.openingRankList,ordinary)||!rankBoundaryMatches(row.closingRankRaw,row.closingRank,row.closingRankList,ordinary))throw new Error('Raw rank, numeric rank or rank list disagree');
        if(!row.openingRankRaw.endsWith('P')&&!row.closingRankRaw.endsWith('P')&&row.openingRank!>row.closingRank!)throw new Error('Opening rank exceeds closing rank');
        seenSourceRows.add(row.sourceTableRow);seen.add(rowIdentity(row));
    }
    return parsed.rows;
}
