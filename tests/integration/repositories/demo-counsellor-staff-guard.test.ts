import { Types } from 'mongoose';
import { describe,expect,it } from 'vitest';
import { Counsellor } from '@/db/models/counselling.model';
import { getAssignableCounsellorById,getCounsellorById,pickCounsellorForAssignment } from '@/db/repositories/counsellor.repository';
import { listAdminReferenceOptions } from '@/db/repositories/admin.repository';
import { DEMO_COUNSELLOR_FINGERPRINTS,isExactDemoCounsellor } from '@/config/demo-counsellors';
function fixture(index:number){
    const {'rating.average':average,'rating.count':count,...identity}=DEMO_COUNSELLOR_FINGERPRINTS[index]!;
    return {...identity,_id:new Types.ObjectId(),rating:{average,count},status:'active',isDeleted:false,isAcceptingLeads:true,activeLeadCount:0};
}
describe('staff assignment seed identity (ephemeral Mongo only)',()=>{
    it('withholds only the exact seed, not an independently edited/nonmatching record, while preserving history',async()=>{
        const demo=fixture(0),edited={...fixture(1),bio:'Independently updated profile',activeLeadCount:2};
        expect(isExactDemoCounsellor(demo)).toBe(true);expect(isExactDemoCounsellor(edited)).toBe(false);
        await Counsellor.collection.insertMany([demo,edited] as never[]);
        expect(await getAssignableCounsellorById(String(demo._id))).toBeNull();
        expect((await getAssignableCounsellorById(String(edited._id)))?._id.toString()).toBe(String(edited._id));
        expect((await getCounsellorById(String(demo._id)))?._id.toString()).toBe(String(demo._id));
        expect((await pickCounsellorForAssignment())?._id.toString()).toBe(String(edited._id));
        expect((await listAdminReferenceOptions('Counsellor','name')).map(row=>String(row._id))).toEqual([String(edited._id)]);
    });
});
