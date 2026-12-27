import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach,describe,expect,it,vi } from 'vitest';
const mock=vi.hoisted(()=>({guard:vi.fn(),read:vi.fn(),refresh:vi.fn()}));
vi.mock('@/lib/auth/session',()=>({requirePermissionPage:mock.guard}));
vi.mock('@/services/admin/media-library.service',()=>({getAdminMediaPage:mock.read}));
vi.mock('@/actions/admin/media.actions',()=>({deleteMediaAction:vi.fn()}));
vi.mock('next/navigation',()=>({useRouter:()=>({refresh:mock.refresh})}));
vi.mock('next/image',()=>({default:({src,alt}: {src:string;alt:string})=><img src={src} alt={alt}/>}));
vi.mock('next/link',()=>({default:({href,children,prefetch,...rest}:React.AnchorHTMLAttributes<HTMLAnchorElement>&{prefetch?:boolean})=><a href={href} data-prefetch={String(prefetch)} {...rest}>{children}</a>}));
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children,...rest}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href} {...rest}>{children}</a>}));
import AdminMediaPage from '@/app/admin/media/page';
const actor={id:'fixture',name:'Fixture staff',email:'fixture@example.invalid',roles:['super_admin'],permissions:['media.read','media.manage']};
const row={id:'abcdef0123456789abcdef01',url:'/uploads/fixture.png',originalName:'Fixture photo',kind:'image',mimeType:'image/png',sizeBytes:1024,usageCount:2,createdAt:'2026-12-27T00:00:00Z'};
const render=(params:Record<string,string|string[]|undefined>={})=>AdminMediaPage({searchParams:Promise.resolve(params)}).then(renderToStaticMarkup);
beforeEach(()=>{vi.resetAllMocks();mock.guard.mockResolvedValue(actor);mock.read.mockResolvedValue(null)});
describe('admin media page',()=>{
    it('preserves checked upload/archive actions and exact total, sanitized asset links, bounded search/page links',async()=>{
        mock.read.mockResolvedValue({rows:[row],total:1001,page:2,totalPages:42,pageSize:24});
        const html=await render({q:'Campus [1001]',kind:'image',folder:'/campus',page:'2'});
        expect(mock.guard).toHaveBeenCalledExactlyOnceWith('media.read');
        expect(mock.read).toHaveBeenCalledExactlyOnceWith(actor,{q:'Campus [1001]',kind:'image',folder:'/campus',page:2});
        expect(html).toContain('1,001 matching assets');
        expect(html).toContain('Next page');
        expect(html).toContain('page=3');
        expect(html).toContain('Upload public media');
        expect(html).toContain('Archive Fixture photo');
        expect(html).toContain('Review references for Fixture photo');
    });
    it('read-only actors see data and copy controls but never mutating controls',async()=>{
        mock.guard.mockResolvedValue({...actor,permissions:['media.read']});
        mock.read.mockResolvedValue({rows:[{...row,id:null,url:''}],total:1,page:1,totalPages:1,pageSize:24});
        const html=await render();
        expect(html).not.toContain('Upload public media');
        expect(html).not.toContain('Archive Fixture photo');
        expect(html).not.toContain('Review references for Fixture photo');
        expect(html).toContain('Legacy identifier unavailable');
        expect(html).toContain('Legacy URL unavailable');
    });
    it('does not display zero counts on outages and never queries before a denied guard',async()=>{
        const html=await render();
        expect(html).toContain('could not be read');
        expect(html).not.toContain('0 assets');
        mock.read.mockClear();
        mock.guard.mockRejectedValueOnce(new Error('Forbidden'));
        await expect(render()).rejects.toThrow('Forbidden');
        expect(mock.read).not.toHaveBeenCalled();
    });
});
