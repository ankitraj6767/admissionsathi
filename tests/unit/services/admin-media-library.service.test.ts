import { ObjectId } from 'mongodb';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock=vi.hoisted(()=>{
    const rows={select:vi.fn(),sort:vi.fn(),skip:vi.fn(),limit:vi.fn(),maxTimeMS:vi.fn(),lean:vi.fn(),exec:vi.fn()};
    const count={maxTimeMS:vi.fn(),exec:vi.fn()};
    return {rows,count,find:vi.fn(),countDocuments:vi.fn(),connect:vi.fn()};
});
vi.mock('@/db/connect',()=>({connectToDatabase:mock.connect}));
vi.mock('@/db/models/site.model',()=>({MediaAsset:{find:mock.find,countDocuments:mock.countDocuments}}));
import { getAdminMediaPage, ADMIN_MEDIA_PROJECTION } from '@/services/admin/media-library.service';
const actor={roles:['super_admin'],permissions:['media.read']};
const query={q:'',folder:'',kind:'' as const,page:1};
beforeEach(()=>{
    vi.resetAllMocks();
    for(const key of ['select','sort','skip','limit','maxTimeMS','lean'] as const)mock.rows[key].mockReturnValue(mock.rows);
    mock.count.maxTimeMS.mockReturnValue(mock.count);
    mock.find.mockReturnValue(mock.rows);mock.countDocuments.mockReturnValue(mock.count);
    mock.rows.exec.mockResolvedValue([]);mock.count.exec.mockResolvedValue(0);mock.connect.mockResolvedValue(undefined);
});
describe('admin media bounded strict list',()=>{
    it('never reads for a non-staff or unauthorized actor',async()=>{
        await expect(getAdminMediaPage({roles:['student'],permissions:['media.read']},query)).rejects.toThrow();
        await expect(getAdminMediaPage({roles:['super_admin'],permissions:[]},query)).rejects.toThrow();
        expect(mock.connect).not.toHaveBeenCalled();
    });
    it('uses exactly one bounded projected find and exact count, skips no legacy active flags or hidden records',async()=>{
        const id=new ObjectId();
        mock.rows.exec.mockResolvedValueOnce([{_id:id,originalName:'Fixture photo',kind:'image',mimeType:'image/png',url:'/uploads/photo.png',sizeBytes:123,usageCount:2,createdAt:new Date(),uploadedBy:'private-user',usedIn:[{documentId:'private-record'}],providerPublicId:'private-provider'}]);
        mock.count.exec.mockResolvedValueOnce(25);
        const report=await getAdminMediaPage(actor,{...query,page:2});
        expect(report).toMatchObject({total:25,page:2,totalPages:2,pageSize:24,rows:[{id:String(id),url:'/uploads/photo.png',usageCount:2}]});
        expect(mock.find).toHaveBeenCalledExactlyOnceWith({isDeleted:{$ne:true}});
        expect(mock.countDocuments).toHaveBeenCalledExactlyOnceWith({isDeleted:{$ne:true}});
        expect(mock.rows.select).toHaveBeenCalledWith(ADMIN_MEDIA_PROJECTION);
        expect(mock.rows.sort).toHaveBeenCalledWith({createdAt:-1,_id:-1});
        expect(mock.rows.skip).toHaveBeenCalledWith(24);
        expect(mock.rows.limit).toHaveBeenCalledWith(24);
        expect(JSON.stringify(report)).not.toContain('private-');
    });
    it('masks unsafe URLs and invalid raw IDs without routing destructive actions to another asset',async()=>{
        mock.rows.exec.mockResolvedValueOnce([{_id:'abcdef0123456789abcdef01',kind:'image',mimeType:'image/svg+xml',url:'javascript:alert(1)',originalName:'Legacy',sizeBytes:-1}]);
        mock.count.exec.mockResolvedValueOnce(1);
        const report=await getAdminMediaPage(actor,query);
        expect(report?.rows[0]).toMatchObject({id:null,url:'',sizeBytes:null});
    });
    it('distinguishes true empty, out-of-range page and failed or inconsistent reads',async()=>{
        expect(await getAdminMediaPage(actor,query)).toMatchObject({total:0,totalPages:1,rows:[]});
        mock.count.exec.mockResolvedValueOnce(30);
        expect(await getAdminMediaPage(actor,{...query,page:99})).toMatchObject({total:30,totalPages:2,rows:[]});
        mock.count.exec.mockResolvedValueOnce(1);
        expect(await getAdminMediaPage(actor,query)).toBeNull();
        mock.rows.exec.mockRejectedValueOnce(new Error('private error'));
        expect(await getAdminMediaPage(actor,query)).toBeNull();
    });
});
