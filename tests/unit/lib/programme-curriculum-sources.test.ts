import { describe, expect, it } from 'vitest';
import p1 from '../../../data/verified/programmes-1.json';
import p2 from '../../../data/verified/programmes-2.json';
import p3 from '../../../data/verified/programmes-3.json';
import manifest from '../../../data/verified/programme-curriculum-sources-1.json';
import { resolveProgrammeReferences, validateProgrammeReferences } from '@/lib/programme-reference-fallback';
import { getProgrammeCurriculumSources, validateProgrammeCurriculumSources } from '@/lib/programme-curriculum-sources';

const institutions = validateProgrammeReferences([p1,p2,p3]);
const data = validateProgrammeCurriculumSources(manifest);
function setup(row = data.rows[0]!) {
    const i = institutions.find(i => i.sourceId === row.sourceId)!;
    const college = { _id:'id',slug:'verified-college', name:i.institutionName, cityName:i.city, stateName:i.state,
        status:'published',isDeleted:false,contact:{website:i.officialWebsite}, courses:[],
        dataSourceNote:'Verified (' + i.sourceId + '): ' + i.rankingSource + '. Identity reviewed.' };
    const relation = { college:'id',collegeName:college.name,collegeSlug:college.slug,courseName:row.programmeName,status:'active',
        provenance:{sourceId:row.sourceId,programmeSourceUrl:row.programmeSourceUrl,retrievedOn:row.programmeRetrievedOn} };
    return {college,relation,i};
}
describe('programme curriculum exact source identity', () => {
    it('all 20 exact verified programmes resolve for active relation and confirmed source-only reference', async () => {
        expect(data.rows).toHaveLength(20);
        for (const row of data.rows) {
            const {college,relation} = setup(row);
            expect(getProgrammeCurriculumSources(college,[relation])).toEqual([row]);
            const references = await resolveProgrammeReferences(college,[],async()=>false);
            expect(getProgrammeCurriculumSources(college,[],references)).toContainEqual(row);
        }
    });
    it('rejects mismatched identities, source IDs, unprovenanced and inactive relations, duplicates and URL substitutions', () => {
        const {college,relation} = setup();
        for (const x of [
            {...college,name:'Wrong'}, {...college,cityName:'Wrong'}, {...college,stateName:'Wrong'},
            {...college,contact:{website:'https://iitm.ac.in.example.org'}}, {...college,dataSourceNote:'Unverified'},
            {...college,status:'draft'}, {...college,isDeleted:true}
        ]) expect(getProgrammeCurriculumSources(x,[relation])).toEqual([]);
        for (const r of [
            {...relation,college:'wrong'}, {...relation,collegeName:'wrong'}, {...relation,collegeSlug:'wrong'},
            {...relation,courseName:'different programme'}, {...relation,status:'inactive'}, {...relation,provenance:null},
            {...relation,provenance:{...relation.provenance,retrievedOn:'2026-12-24'}},
            {...relation,provenance:{...relation.provenance,sourceId:'IR-E-U-0306'}},
            {...relation,provenance:{...relation.provenance,programmeSourceUrl:'https://example.org'}}
        ]) expect(getProgrammeCurriculumSources(college,[r])).toEqual([]);
        expect(getProgrammeCurriculumSources(college,[relation,relation])).toEqual([]);
    });
    it('suppresses source-only links if stored, uncertain, inactive or denormalized relationships exist', async () => {
        const {college,relation,i} = setup();
        for (const answer of [true,null]) {
            const refs = await resolveProgrammeReferences(college,[],async()=>answer);
            expect(getProgrammeCurriculumSources(college,[],refs)).toEqual([]);
        }
        expect(getProgrammeCurriculumSources(college,[],[])).toEqual([]);
        expect(getProgrammeCurriculumSources({...college,courses:['admin-link']},[],i.programmes)).toEqual([]);
        expect(getProgrammeCurriculumSources(college,[{...relation,status:'inactive'}],i.programmes)).toEqual([]);
    });
    it('refuses altered dates, duplicate rows, unofficial URLs, and false credits/syllabus data', () => {
        for (const mutate of [
            (m:typeof manifest) => { m.rows[0]!.sourceUrl='https://iitm.ac.in.example.org/fake'; },
            (m:typeof manifest) => { Object.assign(m.rows[0]!,{cycleLabel:'2027 confirmed'}); },
            (m:typeof manifest) => { m.rows[1]=structuredClone(m.rows[0]!); },
            (m:typeof manifest) => { Object.assign(m.rows[0]!,{subjects:['invented']}); },
        ]) { const m=structuredClone(manifest); mutate(m); expect(()=>validateProgrammeCurriculumSources(m)).toThrow(); }
    });
});
