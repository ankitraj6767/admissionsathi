import { describe, expect, it } from 'vitest';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { authorizeAdminMutation } from '@/lib/auth/admin-mutation';
import { resolveLiveAccess } from '@/lib/auth/live-permissions';
const id='507f1f77bcf86cd799439011', targetId='507f1f77bcf86cd799439012';
const actor={id,roles:['admin'],permissions:['users.manage'],name:'Staff',email:'staff@example.invalid'};
const target={_id:targetId,roles:['content_editor'],extraPermissions:[],deniedPermissions:[],status:'active',email:'editor@example.invalid',phone:'12345678',isDeleted:false};
const resolve=(roles:string[],extra:string[]=[],denied:string[]=[])=>resolveLiveAccess(roles,extra,denied,[{key:'content_editor',permissions:['article.read','article.publish']},{key:'support_agent',permissions:['lead.read']}]).permissions;
const guard=(who:typeof actor,previous:Record<string,unknown>,values:Record<string,unknown>,operation:'update'|'delete'|'restore'='update')=>authorizeAdminMutation(who,ADMIN_RESOURCES.users,previous,values,operation,resolve);
describe('privileged account access-state parity with delegated role management',()=>{
    it('requires roles.manage for actual staff deactivation, activation, deletion, restoration and identity changes',()=>{
        expect(()=>guard(actor,target,{status:'suspended'})).toThrow(/roles.manage/);
        expect(()=>guard(actor,{...target,status:'suspended'},{status:'active'})).toThrow(/roles.manage/);
        expect(()=>guard(actor,target,{},'delete')).toThrow(/roles.manage/);
        expect(()=>guard(actor,{...target,isDeleted:true},{},'restore')).toThrow(/roles.manage/);
        expect(()=>guard(actor,target,{email:'other@example.invalid'})).toThrow(/roles.manage/);
        expect(()=>guard(actor,target,{phone:'123456789'})).toThrow(/roles.manage/);
        expect(()=>guard(actor,target,{name:'New display name',status:'active',email:'editor@example.invalid',phone:'12345678'})).not.toThrow();
    });
    it('bounds delegated mutation by both previous and next effective grants, including downgrade and identity change',()=>{
        const partial={...actor,permissions:['users.manage','roles.manage','article.read']};
        for(const patch of [{roles:['student']},{status:'suspended'},{email:'other@example.invalid'},{deniedPermissions:['article.publish']}]) {
            expect(()=>guard(partial,target,patch)).toThrow(/scope/);
        }
        expect(()=>guard(partial,{...target,isDeleted:true},{},'restore')).toThrow(/scope/);
        expect(()=>guard(partial,target,{},'delete')).toThrow(/scope/);
        expect(()=>guard(partial,target,{name:'Metadata',status:'active'})).not.toThrow();
        const allowed={...partial,permissions:[...partial.permissions,'article.publish']};
        expect(()=>guard(allowed,target,{status:'suspended'})).not.toThrow();
        expect(()=>guard(allowed,{...target,isDeleted:true},{},'restore')).not.toThrow();
        expect(()=>guard(allowed,target,{email:'other@example.invalid'})).not.toThrow();
        expect(()=>guard(allowed,target,{roles:['student']})).not.toThrow();
        expect(()=>guard(allowed,target,{roles:['support_agent']})).toThrow(/grant/);
    });
    it('does not expand staff access, and keeps ordinary student management legitimate',()=>{
        const student={...target,roles:['student']};
        expect(()=>guard(actor,student,{status:'suspended'})).not.toThrow();
        expect(()=>guard(actor,{...student,isDeleted:true},{},'restore')).not.toThrow();
        expect(()=>guard(actor,student,{},'delete')).not.toThrow();
        expect(()=>guard({...actor,permissions:[]},student,{name:'Other'})).toThrow(/users.manage/);
        expect(()=>guard({...actor,permissions:['users.manage','roles.manage']},{...target,roles:['super_admin']},{status:'suspended'})).toThrow(/Super Admin/);
    });
});
