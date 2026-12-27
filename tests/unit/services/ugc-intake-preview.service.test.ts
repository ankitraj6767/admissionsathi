import {describe,expect,it,vi} from 'vitest';
import {getUgcIntakePreview,readUgcIntakeCollisionDocuments,UGC_INTAKE_SCAN_CAP} from '@/services/admin/ugc-intake-preview.service';
import {getUgcIntakeSourceReview} from '@/lib/admin/ugc-intake-preview';
import {getUgcRegistrySourceRows} from '@/lib/ugc-registry-data';
const {connect,find}=vi.hoisted(()=>{
 const find=vi.fn();
 return {connect:vi.fn(async()=>null),find};
});
vi.mock('@/db/connect',()=>({connectToDatabase:connect}));
vi.mock('@/db/models/college.model',()=>({College:{find},Ranking:{find}}));
vi.mock('@/db/models/geo.model',()=>({State:{find},City:{find}}));
const staff={roles:['admin'],permissions:['college.read','college.create']};
const candidate=getUgcRegistrySourceRows().map(row=>getUgcIntakeSourceReview(row.kind,row.sourceId)).find(r=>r?.candidate)!;
describe('UGC intake service permission and fail-closed reads',()=>{
 it('requires both staff permissions before database reads; invalid tuples do not scan',async()=>{
    const read=vi.fn(async()=>null);
    await expect(getUgcIntakePreview({...staff,roles:['student']},candidate.row.kind,candidate.row.sourceId,read)).rejects.toThrow();
    await expect(getUgcIntakePreview({...staff,permissions:['college.read']},candidate.row.kind,candidate.row.sourceId,read)).rejects.toThrow();
    await expect(getUgcIntakePreview(staff,'college','not-source-id',read)).resolves.toBeNull();
    expect(read).not.toHaveBeenCalled();
 });
 it('bounded positive projections include every archived/deleted identity; over-cap is unavailable',async()=>{
    const limit=vi.fn(),maxTimeMS=vi.fn(),lean=vi.fn(),exec=vi.fn(async()=>Array(UGC_INTAKE_SCAN_CAP+1).fill({}));
    const chain={limit,maxTimeMS,lean,exec};
    limit.mockReturnValue(chain);maxTimeMS.mockReturnValue(chain);lean.mockReturnValue(chain);find.mockReturnValue(chain);
    await expect(readUgcIntakeCollisionDocuments()).resolves.toBeNull();
    expect(find).toHaveBeenCalledTimes(4);
    for(const args of find.mock.calls){expect(args[0]).toEqual({});expect(args[2]).toEqual({includeDeleted:true});expect(args[1]).not.toContain('createdBy');}
    expect(limit).toHaveBeenCalledWith(UGC_INTAKE_SCAN_CAP+1);
    expect(maxTimeMS).toHaveBeenCalledWith(5000);
 });
 it('database failure does not become an eligible conclusion',async()=>{
    const preview=await getUgcIntakePreview(staff,candidate.row.kind,candidate.row.sourceId,async()=>{throw new Error('test DB offline');});
    expect(preview?.state).toBe('unavailable');expect(preview?.candidate).toBeUndefined();
 });
});
