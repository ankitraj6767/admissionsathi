import { describe, expect, it } from 'vitest';
import { buildManifestCoverage, MANIFEST_COHORTS, type CoverageCollege, type CoverageRanking } from '@/lib/admin/manifest-coverage';
import { expectedImportId } from '@/lib/admin/import-review';

const neutral = MANIFEST_COHORTS.flatMap(cohort => cohort.sources).find(source => source.kind === 'neutral')!;
if (neutral.kind !== 'neutral') throw new Error('No neutral fixture');
const source = neutral.institution;
const unrelatedId = (index: number) => (1000 + index).toString(16).padStart(24, '0');
const exact = (): CoverageCollege => ({
    _id: expectedImportId('college:' + source.sourceId), name: source.name, cityName: source.city, stateName: source.state,
    ownership: source.ownership, status: 'published', isDeleted: false, contact: { website: source.website },
    dataSourceNote: `Official institution identity (${source.sourceId}): ${source.governmentSource}. Campus: ${source.locationSource}.`,
});
const row = (colleges: CoverageCollege[], rankings: CoverageRanking[] = []) =>
    buildManifestCoverage(colleges, rankings).cohorts.flatMap(c => c.rows).find(r => r.source.institution.sourceId === source.sourceId)!;
describe('request-local manifest identity normalization', () => {
    it('retains exact evidence order, all protected collisions and first-five editor link ordering', () => {
        const matching = exact();
        const archived = { ...matching, _id: unrelatedId(1), status:'archived', isDeleted:true };
        const duplicates = Array.from({length:6},(_,index)=>({
            ...matching, _id:unrelatedId(index+2), name:'Unrelated campus', cityName:'Other city',
            aliases:[source.name], dataSourceNote:'private manual note', contact:{website:'https://unrelated.invalid/'},
        }));
        const result = row([matching,archived,...duplicates]);
        expect(result.state).toBe('conflict');
        expect(result.matchedCount).toBe(8);
        expect(result.matches.map(match=>match.id)).toEqual([matching._id,archived._id,...duplicates.slice(0,3).map(value=>value._id)]);
        expect(result.matches[0].evidence).toEqual([
            'Exact reviewed name or alias','Exact reviewed domain or subdomain','Exact issuer source marker','Expected import document ID',
        ]);
        expect(result.matches[1].deleted).toBe(true);
        expect(JSON.stringify(result)).not.toContain('private manual note');
    });
    it('keeps malformed IDs, aliases, unsafe URL and unrelated suffixes as existing conflict or absence, not a false match', () => {
        const malformed = {...exact(), _id:'not-an-object-id'};
        expect(row([malformed])).toMatchObject({state:'conflict',matchedCount:1,matches:[]});
        const domain = new URL(source.website).hostname.replace(/^www\./,'');
        const fixture = {...exact(), _id:unrelatedId(5), name:'Other institution',cityName:'Other city',dataSourceNote:undefined};
        expect(row([{...fixture,contact:{website:'https://sub.'+domain+'/campus'}}]).state).toBe('conflict');
        expect(row([{...fixture,contact:{website:'https://'+domain+'.invalid/'},aliases:['Unrelated alias']}]).state).toBe('missing');
        expect(row([{...fixture,contact:{website:'not a URL'},aliases:undefined}]).state).toBe('missing');
    });
    it('does not reuse previous snapshot or mutate records; changed names/deletion/rank associations are evaluated afresh', () => {
        const college = exact();
        const snapshot = structuredClone(college);
        expect(row([college]).state).toBe('published_exact');
        expect(college).toEqual(snapshot);
        college.isDeleted=true;
        expect(row([college]).state).toBe('protected');
        college.isDeleted=false;
        const rank:CoverageRanking={_id:unrelatedId(7),college:unrelatedId(8),collegeName:source.name,status:'active'};
        expect(row([college],[rank]).state).toBe('conflict');
        rank.college=college._id;
        expect(row([college],[rank]).state).toBe('published_exact');
    });
});
