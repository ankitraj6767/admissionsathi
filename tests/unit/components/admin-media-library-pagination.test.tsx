// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mock=vi.hoisted(()=>({refresh:vi.fn(),archive:vi.fn(),fetch:vi.fn()}));
vi.mock('@/actions/admin/media.actions',()=>({deleteMediaAction:mock.archive}));
vi.mock('next/navigation',()=>({useRouter:()=>({refresh:mock.refresh})}));
vi.mock('next/image',()=>({default:({src,alt}: {src:string;alt:string})=><div role="img" aria-label={alt} data-src={src}/>}));
vi.mock('next/link',()=>({default:({href,children,prefetch,...rest}:React.AnchorHTMLAttributes<HTMLAnchorElement>&{prefetch?:boolean})=><a href={href} data-prefetch={String(prefetch)} {...rest}>{children}</a>}));
import { MediaLibrary } from '@/components/admin/media-library';
const row={id:'abcdef0123456789abcdef01',url:'/uploads/fixture.png',originalName:'Fixture photo',kind:'image',mimeType:'image/png',sizeBytes:1024,usageCount:0,createdAt:'2026-12-27T00:00:00Z'};
beforeEach(()=>{vi.resetAllMocks();vi.spyOn(window,'confirm').mockReturnValue(true);vi.stubGlobal('fetch',mock.fetch);});
afterEach(()=>{vi.unstubAllGlobals();});
describe('bounded media library existing mutations',()=>{
    it('archives through the existing action and refreshes the selected page',async()=>{
        mock.archive.mockResolvedValue({ok:true,message:'Archived.'});
        render(<MediaLibrary assets={[row]} canManage total={25} page={2} pageSize={24} filtered={false}/>);
        fireEvent.click(screen.getByRole('button',{name:'Archive Fixture photo'}));
        await waitFor(()=>expect(mock.archive).toHaveBeenCalledExactlyOnceWith(row.id));
        expect(mock.refresh).toHaveBeenCalledOnce();
        expect(await screen.findByText('Archived.')).toBeTruthy();
    });
    it('keeps the existing public-only upload form, relative endpoint and confirmation, with selected-page notice',async()=>{
        mock.fetch.mockResolvedValue({ok:true,status:200,json:async()=>({asset:{id:row.id}})});
        render(<MediaLibrary assets={[]} canManage total={1} page={2} pageSize={24} filtered/>);
        fireEvent.change(screen.getByLabelText('Folder'),{target:{value:'/campus'}});
        fireEvent.change(screen.getByLabelText('Alt text'),{target:{value:'Campus photo'}});
        fireEvent.change(screen.getByLabelText('Tags'),{target:{value:'campus,photo'}});
        const file=new File(['fixture'],'fixture.png',{type:'image/png'});
        fireEvent.change(screen.getByLabelText('File'),{target:{files:[file]}});
        await waitFor(()=>expect(mock.fetch).toHaveBeenCalledOnce());
        const [url,options]=mock.fetch.mock.calls[0];
        expect(url).toBe('/api/admin/upload');
        expect(options.method).toBe('POST');
        expect(options.body.get('visibility')).toBe('public');
        expect(options.body.get('folder')).toBe('/campus');
        expect(options.body.get('altText')).toBe('Campus photo');
        expect(options.body.get('tags')).toBe('campus,photo');
        expect(await screen.findByText(/Open the newest page or adjust filters/)).toBeTruthy();
        expect(mock.refresh).toHaveBeenCalledOnce();
    });
});
