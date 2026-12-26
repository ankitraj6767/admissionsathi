import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock=vi.hoisted(()=>({connect:vi.fn(),aggregate:vi.fn(),option:vi.fn(),read:vi.fn(),update:vi.fn(),limit:vi.fn(),write:vi.fn()}));
vi.mock('@/db/connect',()=>({connectToDatabase:mock.connect}));
vi.mock('@/db/models/system.model',()=>({Comparison:{aggregate:mock.aggregate,updateOne:mock.update}}));
import { readOwnerComparisonSharePage,revokeOwnerComparisonRecord } from '@/db/repositories/owner-comparison-share.repository';
import { OWNED_SHARE_DIGEST_PATTERN } from '@/lib/owner-comparison-share';
const owner='507f1f77bcf86cd799439011', id='507f1f77bcf86cd799439012';
const now=new Date('2026-12-26T00:00:00.000Z'), expiry=new Date('2026-12-27T00:00:00.000Z');
const row={_id:new Types.ObjectId(id),collegeSlugs:['first','second','https://else.com','../private'],managed:true,legacy:false,expiryPresent:true,revokedPresent:false,shareExpiresAt:expiry,createdAt:now};
beforeEach(()=>{
    vi.resetAllMocks();
    mock.aggregate.mockReturnValue({option:mock.option}); mock.option.mockReturnValue({exec:mock.read});mock.read.mockResolvedValue([]);
    mock.update.mockReturnValue({maxTimeMS:mock.limit});mock.limit.mockReturnValue({exec:mock.write});mock.write.mockResolvedValue({acknowledged:true,modifiedCount:1});
});
describe('owner comparison record access',()=>{
    it('bounds owner read and projects nonsecret derived share shape only, never hashes/tokens',async()=>{
        const raw={...row,shareId:'LEAK_HASH',guestRevocationHash:'LEAK_PROOF',user:'LEAK_OWNER',title:'LEAK_TITLE',anonymousId:'LEAK_ANON'};
        mock.read.mockResolvedValue([raw,...Array.from({length:24},()=>({...row,_id:new Types.ObjectId()}))]);
        const result=await readOwnerComparisonSharePage(owner,2,now);
        expect(result.items).toHaveLength(24);expect(result.hasNext).toBe(true);
        expect(result.items[0]).toMatchObject({id,collegeSlugs:['first','second'],status:'active',expiresAt:expiry.toISOString()});
        expect(JSON.stringify(result)).not.toContain('LEAK_');
        const [pipeline]=mock.aggregate.mock.calls[0];
        expect(pipeline.slice(0,4)).toEqual([{ $match:{user:new Types.ObjectId(owner),$expr:{$eq:[{$type:'$user'},'objectId']}} },{$sort:{createdAt:-1,_id:-1}},{$skip:24},{$limit:25}]);
        const projection=pipeline[4].$project;
        expect(Object.keys(projection).sort()).toEqual(['_id','collegeSlugs','createdAt','expiryPresent','legacy','managed','revokedPresent','shareExpiresAt','shareRevokedAt'].sort());
        expect(JSON.stringify(projection.managed)).toContain('sha256_');
        expect(projection).not.toHaveProperty('shareId');expect(projection).not.toHaveProperty('guestRevocationHash');
        expect(mock.option).toHaveBeenCalledWith({maxTimeMS:8000});
    });
    it('revokes only exact active owned v1 record with expected expiry and no guest/legacy claims',async()=>{
        expect(await revokeOwnerComparisonRecord(owner,id,expiry.toISOString(),now)).toBe(true);
        expect(mock.update).toHaveBeenCalledExactlyOnceWith({
            _id:id,user:owner,shareId:OWNED_SHARE_DIGEST_PATTERN,guestRevocationHash:{$exists:false},shareRevokedAt:{$exists:false},
            shareExpiresAt:{$eq:expiry,$gt:now,$type:'date'},
            $expr:{$and:[{$eq:[{$type:'$user'},'objectId']},{$eq:[{$type:'$shareId'},'string']},{$eq:[{$type:'$shareExpiresAt'},'date']}]},
        },{$set:{shareRevokedAt:now}});
        mock.write.mockResolvedValueOnce({acknowledged:true,modifiedCount:0});
        expect(await revokeOwnerComparisonRecord(owner,id,expiry.toISOString(),now)).toBe(false);
    });
    it('rejects invalid, stale-expired, or unbounded scopes without a write; strict read errors are not empty',async()=>{
        expect(await revokeOwnerComparisonRecord(owner,id,now.toISOString(),now)).toBe(false);
        expect(await revokeOwnerComparisonRecord('guest',id,expiry.toISOString(),now)).toBe(false);
        expect(await revokeOwnerComparisonRecord(owner,'legacy',expiry.toISOString(),now)).toBe(false);
        expect(await revokeOwnerComparisonRecord(owner,id,'2026-12-27',now)).toBe(false);
        await expect(readOwnerComparisonSharePage(owner,201,now)).rejects.toThrow();
        expect(mock.connect).not.toHaveBeenCalled();
        expect(mock.update).not.toHaveBeenCalled();
        mock.read.mockRejectedValueOnce(new Error('unavailable'));
        await expect(readOwnerComparisonSharePage(owner,1,now)).rejects.toThrow('unavailable');
    });
});
