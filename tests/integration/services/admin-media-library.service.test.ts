import { BSON, ObjectId } from 'mongodb';
import { describe, expect, it } from 'vitest';
import { mongoose } from '@/db/connect';
import { MediaAsset } from '@/db/models/site.model';
import { parseAdminMediaQuery } from '@/lib/admin/media-library-query';
import { getAdminMediaPage, ADMIN_MEDIA_PROJECTION } from '@/services/admin/media-library.service';
const actor={roles:['super_admin'],permissions:['media.read']};
const id=(n:number)=>new ObjectId(n.toString(16).padStart(24,'0'));
const baseDate=new Date('2026-12-27T00:00:00Z');
describe('admin media actual disposable Mongo pagination',()=>{
    it('retains exact active counts and deterministic reachable pages for >1000 assets, escapes search and excludes hidden payload',async()=>{
        const collection=mongoose.connection.db!.collection(MediaAsset.collection.name);
        const items=Array.from({length:1008},(_,index)=>{
            const i=index+1;
            return {_id:id(i),originalName:i===1?'Campus [1001] literal.* photo':'Fixture campus '+i,fileName:'fixture-'+i+'.png',
                url:i===2?'https://evil.invalid/private?token=secret':'/uploads/fixture-'+i+'.png',
                mimeType:'image/png',kind:i%5===0?'document':'image',sizeBytes:2048,folder:i%2===0?'/campus':'/other',
                tags:['fixture'],altText:'Fixture caption',usageCount:20,createdAt:baseDate, ...(i>1001?{isDeleted:true}:i%3===0?{}:{isDeleted:false}),
                uploadedBy:id(99999),providerPublicId:'private-provider',usedIn:Array.from({length:20},(_,j)=>({model:'College',documentId:id(20000+j),field:'fixture'}))};
        });
        await collection.insertMany(items);
        const first=await getAdminMediaPage(actor,parseAdminMediaQuery({}));
        const last=await getAdminMediaPage(actor,parseAdminMediaQuery({page:'42'}));
        expect(first).toMatchObject({total:1001,totalPages:42,page:1,pageSize:24});
        expect(first?.rows.map(row=>row.id)).toEqual(Array.from({length:24},(_,i)=>String(id(1001-i))));
        expect(last?.rows.at(-1)?.id).toBe(String(id(1)));
        expect(last?.rows.find(row=>row.id===String(id(2)))?.url).toBe('');
        const searched=await getAdminMediaPage(actor,parseAdminMediaQuery({q:'[1001] literal.*'}));
        expect(searched?.rows.map(row=>row.id)).toEqual([String(id(1))]);
        const folder=await getAdminMediaPage(actor,parseAdminMediaQuery({folder:'/campus',kind:'document'}));
        expect(folder?.total).toBe(100);
        expect(JSON.stringify(first)).not.toMatch(/private-provider|uploadedBy|usedIn|private-user/);
        expect(await collection.countDocuments({})).toBe(1008);
        // Same existing active list + distinct folder read, full payload vs
        // positive rendered projection; no production data or writes.
        const old=await Promise.all([
            collection.find({isDeleted:{$ne:true}}).sort({createdAt:-1}).limit(100).toArray(),
            collection.countDocuments({isDeleted:{$ne:true}}),
            collection.distinct('folder',{isDeleted:{$ne:true}}),
        ]);
        expect(old[1]).toBe(first?.total);
        expect(old[0]).toHaveLength(100);
        const projected=await collection.find({isDeleted:{$ne:true}},{projection:ADMIN_MEDIA_PROJECTION}).sort({createdAt:-1,_id:-1}).limit(24).toArray();
        const oldBytes=BSON.calculateObjectSize({rows:old[0]});
        const newBytes=BSON.calculateObjectSize({rows:projected});
        expect(newBytes).toBeLessThan(oldBytes/5);
        const {appendFileSync}=await import('node:fs');
        appendFileSync('/tmp/admissionsathi-r46-media-metrics.jsonl',JSON.stringify({scope:'isolated projected page bytes',active:first?.total,oldRows:old[0].length,newRows:first?.rows.length,oldBsonBytes:oldBytes,newBsonBytes:newBytes,newVisibleJsonBytes:Buffer.byteLength(JSON.stringify(first?.rows)),oldQueries:3,newQueries:2})+'\n');
    });
});
