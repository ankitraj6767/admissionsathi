import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks=vi.hoisted(()=>({paginate:vi.fn(),list:vi.fn(),create:vi.fn()}));
vi.mock('@/db/repositories/system.repository',()=>({paginateAuditLogs:mocks.paginate,listAuditLogsForEntity:mocks.list,createAuditLog:mocks.create}));
vi.mock('@/lib/rate-limit',()=>({clientFingerprint:vi.fn()}));
import { getAuditLogScreenData, getEntityAuditTrail } from '@/services/audit.service';
const id='507f1f77bcf86cd799439011';
const actor={id,roles:['admin'],permissions:['audit.view'],name:'Staff',email:'staff@example.invalid'};
const raw={_id:id,entityId:id,entity:'Lead',action:'lead.update',entityLabel:'private-student',actorName:'private-actor',newValues:{email:'private-email',status:'contacted'},outcome:'success',createdAt:'2026-12-25T12:00:00Z'};
beforeEach(()=>{
    mocks.paginate.mockResolvedValue({items:[raw],page:1,pageSize:30,total:1,totalPages:1,hasNext:false,hasPrev:false});
    mocks.list.mockResolvedValue([raw]);
});
describe('audit service direct authorization and privacy',()=>{
    it('denies unauthorized actor before any read and rejects denied entity history',async()=>{
        await expect(getAuditLogScreenData({}, {...actor,permissions:[]})).rejects.toMatchObject({code:'FORBIDDEN'});
        await expect(getAuditLogScreenData({}, {...actor,roles:['student']})).rejects.toMatchObject({code:'FORBIDDEN'});
        await expect(getEntityAuditTrail('Lead',id,actor)).rejects.toMatchObject({code:'FORBIDDEN'});
        expect(mocks.paginate).not.toHaveBeenCalled();expect(mocks.list).not.toHaveBeenCalled();
    });
    it('returns metadata-only denied rows and safe authorized payloads, never private search keys',async()=>{
        const denied=await getAuditLogScreenData({q:'private-student'},actor);
        expect(denied.result.items[0]).toMatchObject({detailsRestricted:true});
        expect(denied.result.items[0]).not.toHaveProperty('newValues');
        expect(mocks.paginate).toHaveBeenCalledWith(expect.objectContaining({filter:{entity:{$in:[]}},projection:expect.any(Object)}));
        const allowed=await getAuditLogScreenData({entity:'Lead'},{...actor,permissions:['audit.view','lead.read']});
        expect(allowed.result.items[0]).toMatchObject({newValues:{status:'contacted'},entityId:id,detailsRestricted:false});
        expect(JSON.stringify(allowed.result.items)).not.toContain('private-');
    });
    it('scopes direct entity trail and validates record identity before query',async()=>{
        const allowed={...actor,permissions:['audit.view','lead.read']};
        await expect(getEntityAuditTrail('Lead','bad-id',allowed)).rejects.toMatchObject({code:'FORBIDDEN'});
        expect(mocks.list).not.toHaveBeenCalled();
        mocks.list.mockResolvedValue([raw,{...raw,entity:'User'},{...raw,entityId:'507f1f77bcf86cd799439012'}]);
        const rows=await getEntityAuditTrail('Lead',id,allowed,500);
        expect(rows).toHaveLength(1);
        expect(rows[0].newValues).toEqual({status:'contacted'});
        expect(mocks.list).toHaveBeenCalledWith('Lead',id,30,expect.any(Object));
    });
});
