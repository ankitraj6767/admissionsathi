import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock=vi.hoisted(()=>({lead:vi.fn(),activities:vi.fn(),counsellors:vi.fn()}));
vi.mock('@/db/repositories/lead.repository',()=>({
    getLeadById:mock.lead,listLeadActivities:mock.activities,
}));
vi.mock('@/db/repositories/counsellor.repository',()=>({
    listCounsellors:mock.counsellors,
}));
import { getLeadDetailData } from '@/services/admin/lead-admin.service';
const id='507f1f77bcf86cd799439011';
const actor={roles:['lead_manager'],permissions:['lead.read','lead.update','lead.assign']};
const lead={_id:id,reference:'AS-FIXTURE',name:'Synthetic student',status:'new',priority:'medium'};
beforeEach(()=>{
    vi.resetAllMocks();mock.lead.mockResolvedValue(lead);mock.activities.mockResolvedValue([{_id:'activity',type:'note'}]);
    mock.counsellors.mockResolvedValue([{_id:'507f1f77bcf86cd799439012',name:'Synthetic counsellor',activeLeadCount:2,isAcceptingLeads:true,privateContact:'private'}]);
});
describe('private lead detail authorization and read minimization',()=>{
    it('denies non-staff and actors lacking lead.read before even checking existence',async()=>{
        await expect(getLeadDetailData({roles:['student'],permissions:actor.permissions},id)).rejects.toThrow();
        await expect(getLeadDetailData({roles:['lead_manager'],permissions:['lead.assign']},id)).rejects.toThrow();
        expect(mock.lead).not.toHaveBeenCalled();
        expect(mock.activities).not.toHaveBeenCalled();
        expect(mock.counsellors).not.toHaveBeenCalled();
    });
    it('one lead detail query, one activity query and exactly one authorized assignment-options query',async()=>{
        const data=await getLeadDetailData(actor,id);
        expect(mock.lead).toHaveBeenCalledExactlyOnceWith(id);
        expect(mock.activities).toHaveBeenCalledExactlyOnceWith(id,60);
        expect(mock.counsellors).toHaveBeenCalledExactlyOnceWith({limit:60});
        expect(data?.lead.reference).toBe(lead.reference);
        expect(data?.activities).toHaveLength(1);
        expect(data?.counsellors).toEqual([{id:'507f1f77bcf86cd799439012',name:'Synthetic counsellor',activeLeadCount:2,isAcceptingLeads:true}]);
        expect(JSON.stringify(data)).not.toContain('privateContact');
    });
    it('read-only/update-only/assign-without-update/owner-withdrawn reads have no assignment options',async()=>{
        for(const permissions of [['lead.read'],['lead.read','lead.update'],['lead.read','lead.assign']]){
            expect((await getLeadDetailData({...actor,permissions},id))?.counsellors).toEqual([]);
        }
        mock.lead.mockResolvedValueOnce({...lead,ownerWithdrawnAt:new Date()});
        expect((await getLeadDetailData(actor,id))?.counsellors).toEqual([]);
        expect(mock.counsellors).not.toHaveBeenCalled();
        expect(mock.lead).toHaveBeenCalledTimes(4);
        expect(mock.activities).toHaveBeenCalledTimes(4);
    });
    it('invalid or missing lead cannot trigger timeline or counsellor lookups',async()=>{
        expect(await getLeadDetailData(actor,'invalid')).toBeNull();
        expect(mock.lead).not.toHaveBeenCalled();
        mock.lead.mockResolvedValueOnce(null);
        expect(await getLeadDetailData(actor,id)).toBeNull();
        expect(mock.activities).not.toHaveBeenCalled();
        expect(mock.counsellors).not.toHaveBeenCalled();
    });
});
