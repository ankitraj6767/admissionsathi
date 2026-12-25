import { describe, expect, it } from 'vitest';
import { auditReadFilter, auditReadProjection, auditViewRow } from '@/lib/admin/audit-view';
const id='507f1f77bcf86cd799439011', actorId='507f1f77bcf86cd799439012';
const actor={id:actorId,roles:['admin'],permissions:['audit.view'],name:'Staff',email:'staff@example.invalid'};
const raw={
    _id:id,entity:'Lead',entityId:id,action:'lead.update',outcome:'success',createdAt:'2026-12-25T12:00:00Z',
    actorId,actorRoles:['admin','private-role'],actorName:'private-person',entityLabel:'private-student',
    requestId:'req_abc123xyz',ipHash:'private-ip',userAgent:'private-agent',message:'private-message',
    previousValues:{status:'new',email:'private-email',name:'private-name',phone:'private-phone',meetingLink:'private-link',nested:{secret:'private-secret'}},
    newValues:{status:'contacted',priority:'high',isDuplicate:false,count:1,ids:['private-id'],source:'private-source',durationMinutes:42,roles:['admin'],permissions:['audit.view'],note:'private-note'},
};
describe('audit privacy positive metadata and permissions',()=>{
    it('denied family reveals fixed action/entity/outcome/time only, no record/actor/values',()=>{
        const visible=auditViewRow(actor,raw)!;
        expect(visible).toEqual({_id:id,entity:'Lead',action:'lead.update',outcome:'success',createdAt:'2026-12-25T12:00:00.000Z',detailsRestricted:true,actorRoles:[]});
        expect(JSON.stringify(visible)).not.toMatch(/private-|req_abc|507f1f77bcf86cd799439012/);
    });
    it('authorized family sees finite typed values and exact record link, not personal or raw payload text',()=>{
        const scoped={...actor,permissions:['audit.view','lead.read']};
        const visible=auditViewRow(scoped,raw)!;
        expect(visible).toMatchObject({entityHref:'/admin/leads/'+id,actorRoles:['admin'],previousValues:{status:'new'},newValues:{status:'contacted',priority:'high',isDuplicate:false,count:1}});
        expect(visible.previousValues).toEqual({status:'new'});
        expect(visible).not.toHaveProperty('actorId');
        expect(JSON.stringify(visible)).not.toContain('private-');
        expect(auditViewRow({...scoped,permissions:[...scoped.permissions,'users.read']},raw)?.actorId).toBe(actorId);
    });
    it('rejects unknown families, arbitrary legacy action/outcome and malformed nested value',()=>{
        expect(auditViewRow(actor,{...raw,entity:'private-family'})).toBeNull();
        const row=auditViewRow({...actor,permissions:['audit.view','lead.read']},{...raw,action:'private-action',outcome:'private-outcome',newValues:{status:{secret:'private-nested'},count:'private-string',roles:['private-role'],isDuplicate:'private-text'}})!;
        expect(row.action).toBe('Other recorded event');expect(row.outcome).toBe('unknown');expect(row.newValues).toBeUndefined();
    });
    it('does not query raw names, labels, IDs or regexes; known action and entity names match exactly',()=>{
        expect(auditReadFilter({q:'private-student'})).toEqual({entity:{$in:[]}});
        expect(auditReadFilter({q:'lead.update',entity:'Lead'})).toEqual({entity:{$in:['Lead']},$or:[{entity:'Lead',action:{$in:['Lead.update','lead.update']}}]});
        expect(JSON.stringify(auditReadFilter({q:'x.*@example.invalid'}))).not.toMatch(/x\.\*|example|actorName|entityLabel|\$regex/);
    });
    it('Mongo projection gates private detail on permitted family and excludes full raw fields',()=>{
        const projection=auditReadProjection({...actor,permissions:['audit.view','college.read']});
        const encoded=JSON.stringify(projection);
        expect(encoded).not.toMatch(/actorName|entityLabel|ipHash|userAgent|\$previousValues"|\$newValues"|\.(?:passwordHash|meetingLink|phone|email|message)"/);
        expect(projection.actorId).toEqual({$literal:null});
        expect(projection.previousValues).toMatchObject({$cond:[{$in:['$entity',['City','College','CollegeCourse','Ranking','State']]},expect.any(Object),null]});
        expect(()=>auditReadProjection({...actor,permissions:[]})).toThrow(/audit.view/);
    });
});
