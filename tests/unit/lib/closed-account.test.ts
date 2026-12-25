import { describe, expect, it } from 'vitest';
import { isClosedAccountTombstone } from '@/lib/auth/closed-account';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { adminDetailProjection, adminDetailViewSnapshot, adminFormViewSnapshot, adminListProjection, adminListViewRow } from '@/lib/admin/view-data';
const id='507f1f77bcf86cd799439011', email=`deleted-${id}@deleted.invalid`;
describe('exact closure marker and legacy account fingerprint', () => {
    it('recognizes exact legacy identity even if old generic restore already cleared flags', () => {
        expect(isClosedAccountTombstone({_id:id,email,status:'active',roles:['student'],isDeleted:false})).toBe(true);
        expect(isClosedAccountTombstone({_id:id,email:'ordinary@example.invalid',status:'suspended',isDeleted:true})).toBe(false);
        expect(isClosedAccountTombstone({_id:id,email:'deleted-507f1f77bcf86cd799439012@deleted.invalid',name:'Deleted user'})).toBe(false);
        expect(isClosedAccountTombstone({_id:id,email:'not-an-id@deleted.invalid',name:'Deleted user'})).toBe(false);
        expect(isClosedAccountTombstone({_id:id,email:'other@example.invalid',selfClosedAt:new Date()})).toBe(true);
        expect(isClosedAccountTombstone({_id:id,email:'other@example.invalid',selfClosedAt:'malformed-marker'})).toBe(true);
    });
    it('exposes only a derived noneditable state, not the raw marker or private credential data', () => {
        const resource=ADMIN_RESOURCES.users;
        const row={_id:id,email:'ordinary@example.invalid',selfClosedAt:'private-marker',passwordHash:'private-hash',credentialVersion:4};
        expect(adminListProjection(resource)).toHaveProperty('selfClosedAt',1);
        expect(adminDetailProjection(resource)).toHaveProperty('selfClosedAt',1);
        for(const view of [adminListViewRow(resource,row),adminDetailViewSnapshot(resource,row)]) {
            expect(view.closedAccount).toBe(true);
            expect(JSON.stringify(view)).not.toMatch(/private-marker|private-hash|credentialVersion|selfClosedAt/);
        }
        expect(adminFormViewSnapshot(resource,row)).not.toHaveProperty('selfClosedAt');
    });
});
