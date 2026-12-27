import { describe, expect, it } from 'vitest';
import { parseAdminMediaQuery, adminMediaHref, ADMIN_MEDIA_MAX_PAGE } from '@/lib/admin/media-library-query';
import { publicPrefetchMode } from '@/lib/public-link-prefetch';
import { adminMediaFilter } from '@/services/admin/media-library.service';
describe('strict admin media navigation controls',()=>{
    it('parses exact scalar query, folder, type and bounded page; private links never prefetch',()=>{
        const q=parseAdminMediaQuery({q:'  Campus [1001]  ',folder:'college/logos/',kind:'image',page:'42'});
        expect(q).toEqual({q:'Campus [1001]',folder:'/college/logos',kind:'image',page:42});
        const href=adminMediaHref(q,43);
        expect(publicPrefetchMode(href)).toBe('none');
        expect(href).toContain('page=43');
        expect(parseAdminMediaQuery({page:'99999'}).page).toBe(ADMIN_MEDIA_MAX_PAGE);
        expect(parseAdminMediaQuery({q:['x'],folder:'../private',kind:'unknown',page:'1e9'})).toEqual({q:'',folder:'',kind:'',page:1});
        expect(parseAdminMediaQuery({q:'x'.repeat(200)}).q).toHaveLength(80);
        expect(parseAdminMediaQuery({folder:'/'}).folder).toBe('/');
        expect(parseAdminMediaQuery({q:'secret\nline'}).q).toBe('');
    });
    it('uses literal regex search and exact active status/folder/kind constraints',()=>{
        const query=parseAdminMediaQuery({q:'[1001].*',folder:'/campus',kind:'image'});
        const filter=adminMediaFilter(query);
        const rx=new RegExp('\\[1001\\]\\.\\*','i');
        expect(filter).toEqual({isDeleted:{$ne:true},folder:'/campus',kind:'image',
            $or:[{originalName:rx},{fileName:rx},{altText:rx},{caption:rx},{tags:rx}]});
    });
});
