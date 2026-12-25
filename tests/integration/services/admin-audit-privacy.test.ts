import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { AuditLog } from '@/db/models/system.model';
import { getAuditLogScreenData, getEntityAuditTrail } from '@/services/audit.service';
import { paginateAuditLogs } from '@/db/repositories/system.repository';
import { auditReadFilter, auditReadProjection } from '@/lib/admin/audit-view';
const actorId=new Types.ObjectId(), leadId=new Types.ObjectId(), userId=new Types.ObjectId();
const actor={id:String(actorId),roles:['admin'],permissions:['audit.view','lead.read'],name:'Staff',email:'staff@example.invalid'};
describe('real scoped audit projection (ephemeral Mongo only)',()=>{
    it('releases authorized typed status and denied event metadata without raw private values or search inference',async()=>{
        await AuditLog.create([
            {actor:actorId,actorName:'private-staff',actorRoles:['admin','unknown-role'],entity:'Lead',entityId:String(leadId),entityLabel:'private-lead',action:'lead.update',outcome:'success',previousValues:{status:'new',name:'private-name'},newValues:{status:'contacted',email:'private-email',count:1,isDuplicate:false,ids:['private-id'],role:{secret:'private-secret'}},ipHash:'private-ip',requestId:'req_abc123xyz'},
            {actor:actorId,actorName:'private-person',actorRoles:['admin'],entity:'User',entityId:String(userId),entityLabel:'private-user',action:'User.update',outcome:'success',newValues:{email:'private-user-mail',status:'suspended',roles:['super_admin']}},
            {entity:'UnknownLegacy',action:'private-unknown',outcome:'success',newValues:{secret:'private-legacy'}},
        ]);
        const projected=await paginateAuditLogs({filter:auditReadFilter({}),page:1,pageSize:30,projection:auditReadProjection(actor)});
        expect(projected.total).toBe(2);
        const denied=projected.items.find(row=>row.entity==='User');
        expect(denied).toMatchObject({entity:'User',entityId:null,previousValues:null,newValues:null,actorId:null,actorRoles:null,requestId:null});
        expect(JSON.stringify(projected)).not.toContain('private-');
        const result=await getAuditLogScreenData({},actor);
        expect(result.result.items.find(row=>row.entity==='Lead')).toMatchObject({detailsRestricted:false,entityId:String(leadId),previousValues:{status:'new'},newValues:{status:'contacted',count:1,isDuplicate:false},actorRoles:['admin']});
        expect(result.result.items.find(row=>row.entity==='User')).toMatchObject({detailsRestricted:true,actorRoles:[]});
        expect(JSON.stringify(result)).not.toContain('private-');
        expect((await getAuditLogScreenData({q:'private-user'},actor)).result.total).toBe(0);
        expect((await getAuditLogScreenData({q:'lead.update'},actor)).result.total).toBe(1);
        await expect(getEntityAuditTrail('User',String(userId),actor)).rejects.toMatchObject({code:'FORBIDDEN'});
        expect(await getEntityAuditTrail('Lead',String(leadId),actor)).toHaveLength(1);
        const permitted=await getAuditLogScreenData({entity:'User'},{...actor,permissions:[...actor.permissions,'users.read']});
        expect(permitted.result.items[0]).toMatchObject({actorId:String(actorId),newValues:{status:'suspended',roles:['super_admin']}});
        expect(JSON.stringify(permitted)).not.toContain('private-');
    });
});
