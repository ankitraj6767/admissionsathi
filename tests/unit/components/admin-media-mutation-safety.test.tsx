// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mock=vi.hoisted(()=>({refresh:vi.fn(),archive:vi.fn(),fetch:vi.fn()}));
vi.mock('@/actions/admin/media.actions',()=>({deleteMediaAction:mock.archive}));
vi.mock('next/navigation',()=>({useRouter:()=>({refresh:mock.refresh})}));
vi.mock('next/image',()=>({default:({src,alt}: {src:string;alt:string})=><div role="img" aria-label={alt} data-src={src}/>}));
vi.mock('next/link',()=>({default:({href,children}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href}>{children}</a>}));
import { MediaLibrary } from '@/components/admin/media-library';
const row={id:'abcdef0123456789abcdef01',url:'/uploads/fixture.png',originalName:'Fixture photo',kind:'image',mimeType:'image/png',sizeBytes:1024,usageCount:0,createdAt:'2026-12-27T00:00:00Z'};
const file=new File(['fixture'],'fixture.png',{type:'image/png'});
const fixture=()=>render(<MediaLibrary assets={[row]} canManage total={1} page={1} pageSize={24} filtered={false}/>);
const selectFile=()=>fireEvent.change(screen.getByLabelText('File'),{target:{files:[file]}});
const archive=()=>screen.getByRole('button',{name:'Archive Fixture photo'});
describe('public media mutation safety',()=>{
    beforeEach(()=>{vi.resetAllMocks();vi.spyOn(window,'confirm').mockReturnValue(true);vi.stubGlobal('fetch',mock.fetch);});
    afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();});
    it('keeps metadata locked during upload and rejects overlapping upload/archive',async()=>{
        let resolve!:(value:unknown)=>void;
        mock.fetch.mockImplementation(()=>new Promise(done=>{resolve=done;}));
        fixture();const alt=screen.getByLabelText('Alt text');fireEvent.change(alt,{target:{value:'Original alt'}});
        act(()=>{selectFile();selectFile();});
        expect(mock.fetch).toHaveBeenCalledTimes(1);
        expect(mock.fetch.mock.calls[0][1].body.get('altText')).toBe('Original alt');
        expect(alt).toBeDisabled();expect(archive()).toBeDisabled();expect(screen.getByLabelText('File')).toBeDisabled();
        fireEvent.change(alt,{target:{value:'Unintended later edit'}});fireEvent.click(archive());
        expect(mock.archive).not.toHaveBeenCalled();
        await act(async()=>resolve({ok:true,status:200,json:async()=>({asset:{id:row.id}})}));
        expect(await screen.findByRole('status')).toHaveTextContent('fixture.png uploaded');
        expect(alt).toHaveValue('');expect(alt).not.toBeDisabled();
    });
    it.each(['transport','500','malformed success'])('blocks replay if public upload outcome is %s',async kind=>{
        if(kind==='transport')mock.fetch.mockRejectedValue(new Error('Response lost'));
        else mock.fetch.mockResolvedValue({ok:kind==='malformed success',status:kind==='500'?500:200,json:async()=>({error:'Unknown'})});
        fixture();const alt=screen.getByLabelText('Alt text');fireEvent.change(alt,{target:{value:'Draft alt'}});selectFile();
        expect(await screen.findByRole('alert')).toHaveTextContent('may already be publicly accessible');
        expect(alt).toHaveValue('Draft alt');expect(alt).toBeDisabled();expect(archive()).toBeDisabled();
        selectFile();expect(mock.fetch).toHaveBeenCalledTimes(1);
        vi.mocked(window.confirm).mockReturnValue(false);
        fireEvent.click(screen.getByRole('button',{name:'Reload media library for review'}));
        expect(alt).toHaveValue('Draft alt');expect(screen.getByLabelText('File')).toBeDisabled();
    });
    it('keeps known pre-storage rejection correctable and exact public confirmation',async()=>{
        mock.fetch.mockResolvedValueOnce({ok:false,status:400,json:async()=>({error:'Invalid upload format'})}).mockResolvedValueOnce({ok:true,status:200,json:async()=>({asset:{id:row.id}})});
        fixture();vi.mocked(window.confirm).mockReturnValueOnce(false);selectFile();expect(mock.fetch).not.toHaveBeenCalled();
        selectFile();expect(await screen.findByRole('alert')).toHaveTextContent('Invalid upload format');
        expect(screen.getByLabelText('File')).not.toBeDisabled();selectFile();
        await waitFor(()=>expect(mock.fetch).toHaveBeenCalledTimes(2));
    });
    it('blocks repeat archive and upload after uncertain archive response',async()=>{
        mock.archive.mockRejectedValueOnce(new Error('Lost archive response'));
        fixture();fireEvent.click(archive());
        expect(await screen.findByRole('alert')).toHaveTextContent('library record may already have changed');
        expect(archive()).toBeDisabled();expect(screen.getByLabelText('File')).toBeDisabled();
        fireEvent.click(archive());selectFile();
        expect(mock.archive).toHaveBeenCalledTimes(1);expect(mock.fetch).not.toHaveBeenCalled();
    });
    it('prevents public upload while an archive is pending',async()=>{
        let resolve!:(value:unknown)=>void;mock.archive.mockImplementation(()=>new Promise(done=>{resolve=done;}));
        fixture();fireEvent.click(archive());expect(screen.getByLabelText('File')).toBeDisabled();
        selectFile();expect(mock.fetch).not.toHaveBeenCalled();
        await act(async()=>resolve({ok:true,data:{id:row.id}}));
        expect(await screen.findByRole('status')).toHaveTextContent('Archived');
        expect(screen.getByLabelText('File')).not.toBeDisabled();
    });
});
