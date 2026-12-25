import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { College, Ranking } from '@/db/models/college.model';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { updateResourceDoc, deleteResourceDoc, bulkUpdateStatus } from '@/services/admin/crud.service';
import { REVIEWED_COHORTS, expectedImportId } from '@/lib/admin/import-review';
import { resolvePermissions } from '@/lib/auth/rbac';
const row=REVIEWED_COHORTS[0].institutions[0], id=expectedImportId('college:'+row.sourceId), rankId=expectedImportId('ranking:'+row.sourceId+':'+row.rankingYear);
const actor={id:String(new Types.ObjectId()),roles:['super_admin'],permissions:resolvePermissions(['super_admin']),name:'Fixture',email:'fixture@example.invalid'};
const note='Source ('+row.sourceId+'): '+row.rankingSource+'.';
describe('real Mongo historical rank guards (ephemeral synthetic fixtures only)',()=>{
    it('preserves actual dotted summary and note through CAS while permitting manual ranking corrections',async()=>{
        const manualId=new Types.ObjectId();
        const common={name:row.name,status:'published',ownership:row.ownership,isDeleted:false,ranking:{nirfCategory:row.rank,nirfCategoryName:row.category,year:row.rankingYear},contact:{website:row.website},updatedAt:new Date('2026-01-01')};
        await College.collection.insertMany([{...common,_id:new Types.ObjectId(id),slug:'historical-fixture',dataSourceNote:note},{...common,_id:manualId,slug:'manual-fixture',dataSourceNote:'Manual reviewed note'}] as never[]);
        await expect(updateResourceDoc(ADMIN_RESOURCES.colleges,id,{'ranking.nirfCategory':row.rank+1},actor)).rejects.toMatchObject({code:'CONFLICT'});
        await expect(updateResourceDoc(ADMIN_RESOURCES.colleges,id,{description:'Editorial correction'},actor)).resolves.toMatchObject({id});
        const stored=await College.findById(id).lean();
        expect(stored).toMatchObject({description:'Editorial correction',ranking:{nirfCategory:row.rank,year:row.rankingYear},dataSourceNote:note});
        await expect(updateResourceDoc(ADMIN_RESOURCES.colleges,String(manualId),{'ranking.nirfCategory':row.rank+1},actor)).resolves.toMatchObject({id:String(manualId)});
        expect(await College.findById(manualId).lean()).toMatchObject({ranking:{nirfCategory:row.rank+1,year:row.rankingYear},dataSourceNote:'Manual reviewed note'});
    });
    it('keeps canonical ranking record intact, enriches evidence and permits only exact reviewed correction',async()=>{
        await Ranking.collection.insertOne({_id:new Types.ObjectId(rankId),college:new Types.ObjectId(id),collegeName:row.name,publisher:'NIRF',year:row.rankingYear,categoryName:row.category,rank:row.rank,score:row.score,sourceUrl:row.rankingSource,status:'active',updatedAt:new Date('2026-01-01')} as never);
        const evidence={sourceRetrievedAt:new Date('2026-01-01'),sourceNote:'Reviewed exact historical table entry.'};
        await expect(updateResourceDoc(ADMIN_RESOURCES.rankings,rankId,{rank:row.rank+1,...evidence},actor)).rejects.toMatchObject({code:'CONFLICT'});
        await expect(deleteResourceDoc(ADMIN_RESOURCES.rankings,rankId,actor)).rejects.toMatchObject({code:'CONFLICT'});
        await expect(bulkUpdateStatus(ADMIN_RESOURCES.rankings,[rankId],'inactive',actor)).rejects.toMatchObject({code:'CONFLICT'});
        await updateResourceDoc(ADMIN_RESOURCES.rankings,rankId,evidence,actor);
        expect(await Ranking.findById(rankId).lean()).toMatchObject({rank:row.rank,status:'active',sourceNote:evidence.sourceNote});
        // Simulate historical corruption in this isolated fixture; only exact
        // reviewed correction is accepted through the generic editor.
        await Ranking.collection.updateOne({_id:new Types.ObjectId(rankId)},{$set:{rank:row.rank+1}});
        await expect(updateResourceDoc(ADMIN_RESOURCES.rankings,rankId,{rank:row.rank,...evidence},actor)).resolves.toMatchObject({id:rankId});
        expect(await Ranking.findById(rankId).lean()).toMatchObject({rank:row.rank,status:'active',sourceUrl:row.rankingSource});
    });
});
