import { describe, expect, it } from 'vitest';
import { adminListProjection, adminListViewRow } from '@/lib/admin/view-data';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { REVIEWED_COHORTS, expectedImportId } from '@/lib/admin/import-review';
import { importedCollegeAttribution, protectHistoricalCollege, canonicalHistoricalRanking, exactCanonicalHistoricalRanking, protectHistoricalRanking, preserveOmittedHistoricalRankFields } from '@/lib/admin/historical-nirf-integrity';
const row=REVIEWED_COHORTS[0].institutions[0];
const collegeId=expectedImportId('college:'+row.sourceId), rankingId=expectedImportId('ranking:'+row.sourceId+':'+row.rankingYear);
const note='Source ('+row.sourceId+'): '+row.rankingSource+'. Other profile metrics not verified.';
const college={_id:collegeId,name:row.name,dataSourceNote:note,ranking:{nirfCategory:row.rank,nirfCategoryName:row.category,year:row.rankingYear},city:'city',state:'state',ownership:row.ownership,contact:{website:row.website}};
const ranking={_id:rankingId,publisher:'NIRF',year:row.rankingYear,categoryName:row.category,college:collegeId,rank:row.rank,score:row.score,sourceUrl:row.rankingSource,status:'active'};
const manualId='507f1f77bcf86cd799439011';
describe('exact reviewed historical source integrity, no fuzzy/manual locks',()=>{
    it('protects deterministic imported IDs and only exact source marker attribution, not names or near-matching URLs',()=>{
        expect(importedCollegeAttribution(college)).toBe(true);
        expect(importedCollegeAttribution({_id:collegeId,dataSourceNote:'Previously altered'})).toBe(true);
        expect(importedCollegeAttribution({_id:manualId,name:row.name,dataSourceNote:note})).toBe(true);
        expect(importedCollegeAttribution({_id:manualId,name:row.name,dataSourceNote:'Official source '+row.rankingSource})).toBe(false);
        expect(importedCollegeAttribution({_id:manualId,dataSourceNote:note.replace(row.rankingSource,row.rankingSource+'.spoof.invalid')})).toBe(false);
    });
    it('denies imported rank, identity and attribution rewrite/clear while stripping unchanged legacy values',()=>{
        for(const patch of [{'ranking.nirfCategory':row.rank+1},{'ranking.nirfCategory':undefined},{'ranking.nirfCategoryName':'Other'},{dataSourceNote:''},{name:'Other institution'},{city:'elsewhere'},{'contact.website':'https://example.edu'}]){
            expect(()=>protectHistoricalCollege(college,patch)).toThrow(/reviewed historical/);
        }
        const unchanged={'ranking.nirfCategory':row.rank,'ranking.nirfCategoryName':row.category,dataSourceNote:note,name:row.name,description:'Metadata edit'};
        protectHistoricalCollege(college,unchanged);
        expect(unchanged).toEqual({description:'Metadata edit'});
        expect(()=>protectHistoricalCollege(null,{dataSourceNote:note})).toThrow(/source identifiers/);
        expect(()=>protectHistoricalCollege({_id:manualId},{dataSourceNote:note})).toThrow(/source identifiers/);
        const manual={_id:manualId,name:row.name,ranking:{nirfCategory:12},dataSourceNote:'Manual source review: '+row.rankingSource};
        const patch={'ranking.nirfCategory':13,dataSourceNote:'Updated manual review'};
        expect(()=>protectHistoricalCollege(manual,patch)).not.toThrow();
        expect(patch).toEqual({'ranking.nirfCategory':13,dataSourceNote:'Updated manual review'});
        expect(preserveOmittedHistoricalRankFields('College',{description:'Edit'},{description:'Edit','ranking.nirfCategory':undefined,dataSourceNote:undefined})).toEqual({description:'Edit'});
    });
    it('preserves canonical actual values and evidence enrichment; exact reviewed repair allowed',()=>{
        expect(canonicalHistoricalRanking(ranking)).toEqual(row);
        expect(exactCanonicalHistoricalRanking(ranking,row)).toBe(true);
        for(const patch of [{rank:row.rank+1},{score:row.score+1},{publisher:'Other'},{year:row.rankingYear+1},{categoryName:'Wrong'},{college:manualId},{sourceUrl:'https://other.edu'},{status:'archived'}]){
            expect(()=>protectHistoricalRanking(ranking,patch,'update')).toThrow(/historical NIRF/);
        }
        expect(()=>protectHistoricalRanking(ranking,{},'delete')).toThrow(/deletion/);
        expect(()=>protectHistoricalRanking(ranking,{status:'inactive'},'bulk')).toThrow(/disabling/);
        const evidence={sourceRetrievedAt:new Date('2026-01-01'),sourceNote:'Reviewed exact 2025 issuer table.'};
        expect(()=>protectHistoricalRanking(ranking,evidence,'update')).not.toThrow();
        expect(()=>protectHistoricalRanking({...ranking,rank:row.rank+1},evidence,'update')).toThrow(/exact reviewed/);
        expect(()=>protectHistoricalRanking({...ranking,rank:row.rank+1},{rank:row.rank,...evidence},'update')).not.toThrow();
    });
    it('derives the pinned list affordance without exposing hidden source URL or college reference',()=>{
        expect(adminListProjection(ADMIN_RESOURCES.rankings)).toMatchObject({college:1,sourceUrl:1});
        const view=adminListViewRow(ADMIN_RESOURCES.rankings,ranking);
        expect(view.historicalRankingLocked).toBe(true);
        expect(view).not.toHaveProperty('college');expect(view).not.toHaveProperty('sourceUrl');
        expect(adminListViewRow(ADMIN_RESOURCES.rankings,{...ranking,_id:manualId,college:manualId})).not.toHaveProperty('historicalRankingLocked');
    });
    it('denies competing generic row in pinned scope and leaves manual, new-year/category and unrelated publisher workflows available',()=>{
        const newRow={...ranking,_id:undefined};
        expect(()=>protectHistoricalRanking(null,newRow,'create')).toThrow(/owned by the reviewed import/);
        expect(()=>protectHistoricalRanking(null,{...newRow,publisher:' nirf ',categoryName:row.category.toLowerCase(),college:collegeId.toUpperCase()},'create')).toThrow(/owned by the reviewed import/);
        for(const patch of [{...newRow,year:row.rankingYear+1},{...newRow,categoryName:'Other category'},{...newRow,college:manualId},{...newRow,publisher:'Other publisher'}]){
            expect(()=>protectHistoricalRanking(null,patch,'create')).not.toThrow();
        }
        const manual={...ranking,_id:manualId,college:manualId};
        expect(canonicalHistoricalRanking(manual)).toBeUndefined();
        expect(()=>protectHistoricalRanking(manual,{rank:row.rank+1},'update')).not.toThrow();
        const conflict={...ranking,_id:manualId,sourceUrl:'https://other.edu'};
        expect(()=>protectHistoricalRanking(conflict,{status:'inactive'},'update')).not.toThrow();
        expect(()=>protectHistoricalRanking(conflict,{},'delete')).not.toThrow();
    });
});
