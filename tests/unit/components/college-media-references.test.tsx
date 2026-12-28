// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import manifest from '../../../data/verified/institution-media-references-1.json';
import manifest6 from '../../../data/verified/institution-campus-photo-preview-6.json';
import manifest7 from '../../../data/verified/institution-campus-photo-preview-7.json';
import manifest8 from '../../../data/verified/institution-campus-photo-preview-8.json';
import manifest9 from '../../../data/verified/institution-campus-photo-preview-9.json';
import ranked5 from '../../../data/verified/ranked-campus-media-5.json';
import ranked6 from '../../../data/verified/ranked-campus-media-6.json';
import ranked7 from '../../../data/verified/ranked-campus-media-7.json';
import ranked8 from '../../../data/verified/ranked-campus-media-8.json';
import ranked9 from '../../../data/verified/ranked-campus-media-9.json';
import CollegeGalleryPage from '@/app/(public)/colleges/[slug]/gallery/page';
import { CollegeMediaReferences } from '@/components/colleges/college-media-references';
import { getInstitutionMediaReferences, validateInstitutionMediaReferences } from '@/lib/institution-media-references';

const mock = vi.hoisted(() => ({ getCollegeDetail:vi.fn() }));
vi.mock('@/services/college.service',()=>({ getCollegeDetail:mock.getCollegeDetail }));
vi.mock('next/navigation',()=>({notFound:()=>{throw Error('not found');}}));

const data = validateInstitutionMediaReferences(manifest);
function profile(row: typeof data.rows[number]) {
    return {
        _id: 'reviewed-profile', slug: 'reviewed-college', name: row.institutionName, cityName: row.city,
        stateName: row.state, ownership: row.ownership, status: 'published', isDeleted: false,
        contact: {website:row.officialWebsite}, gallery: [],
        dataSourceNote:'Identity and ownership reviewed; NIRF ('+row.sourceId+'): '+row.rankingSource+'. Other profile metrics not verified.',
    };
}

describe('Source-reviewed campus media lane', () => {
    it('renders a local lazy photograph and visible attribution/license, without remote images or players', () => {
        const r=data.rows[0]!;
        render(<CollegeMediaReferences reference={r} reviewedOn={data.retrievedOn}/>);
        const photo=r.photos[0]!;
        expect(screen.getByRole('img',{name:photo.caption})).toHaveAttribute('src',photo.preview.path);
        expect(screen.getByRole('img',{name:photo.caption})).toHaveAttribute('loading','lazy');
        expect(screen.getByText(/Photograph: Vaikoovery/)).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/CC BY-SA 4.0/})).toHaveAttribute('href',photo.licenseUrl);
        const file=screen.getByRole('link',{name:/View original file and attribution/});
        expect(file).toHaveAttribute('href',photo.sourceUrl);
        expect(file).toHaveAttribute('target','_blank');
        expect(file).toHaveAttribute('rel','noopener noreferrer');
        const video=screen.getByRole('link',{name:/A campus melange/});
        expect(video).toHaveAttribute('href','https://www.youtube.com/watch?v=ZDyMtQtuhtU');
        expect(screen.getByRole('link',{name:/Institution page linking this video/})).toHaveAttribute('href','https://heritage.iitm.ac.in/virtual-tours/video-tours-of-campus');
        expect(document.querySelectorAll('iframe,video,audio')).toHaveLength(0);
        expect([...document.querySelectorAll('img')].every(img=>img.getAttribute('src')?.startsWith('/media/verified-campus/'))).toBe(true);
    });
    it('shows a truthful missing-photo explanation and official links for a logo-only candidate', () => {
        const r=data.rows.find(row=>row.sourceId==='IR-L-C-19328')!;
        render(<CollegeMediaReferences reference={r} reviewedOn={data.retrievedOn}/>);
        expect(screen.getByText(/logo, not a campus photograph/)).toBeInTheDocument();
        expect(screen.queryByRole('img')).toBeNull();
        expect(screen.getByRole('link',{name:/Symbiosis Law School Pune photo and video gallery/})).toHaveAttribute('href','https://www.symlaw.ac.in/gallery.php');
    });
    it('keeps the editor-managed gallery separate and makes source media discoverable on the real college page', async () => {
        const r=data.rows[0]!;
        const p=profile(r);
        mock.getCollegeDetail.mockResolvedValue({college:{...p,gallery:[{kind:'image',url:'/uploads/editor-photo.jpg',caption:'Editor supplied photograph',displayOrder:0}]}});
        render(await CollegeGalleryPage({params:Promise.resolve({slug:p.slug})}));
        expect(screen.getByText('Editor supplied photograph')).toBeInTheDocument();
        expect(screen.getByText('Source-reviewed campus media')).toBeInTheDocument();
        expect(screen.getByRole('img',{name:r.photos[0]!.caption})).toHaveAttribute('src',r.photos[0]!.preview.path);
    });
    it('does not show a contradictory no-media message on a source-reviewed profile without editor media', async () => {
        const p=profile(data.rows[0]!);
        mock.getCollegeDetail.mockResolvedValue({college:p});
        render(await CollegeGalleryPage({params:Promise.resolve({slug:p.slug})}));
        expect(screen.getByText('No editor-uploaded gallery media')).toBeInTheDocument();
        expect(screen.queryByText('No published campus media available')).toBeNull();
        expect(screen.getByText('Source-reviewed campus media')).toBeInTheDocument();
    });
    it('fails closed on an unreviewed identity while retaining the original gallery empty state', async () => {
        const p={...profile(data.rows[0]!), name:'Different institution'};
        expect(getInstitutionMediaReferences(p)).toBeNull();
        mock.getCollegeDetail.mockResolvedValue({college:p});
        render(await CollegeGalleryPage({params:Promise.resolve({slug:p.slug})}));
        expect(screen.getByText('No published campus media available')).toBeInTheDocument();
        expect(screen.queryByText('Source-reviewed campus media')).toBeNull();
    });
});

describe('cohort6 exact licensed photos on actual gallery page',()=>{
 it('shows SPPU reviewed photo rather than an empty gallery; preserves attribution and local-only asset',async()=>{
  const row=manifest6.rows.find(r=>r.sourceId==='IR-O-U-0323')!,photo=row.photos[0]!;
  const p={_id:'reviewed-profile',slug:'savitribai-phule-pune-university-pune',name:row.institutionName,cityName:row.city,stateName:row.state,ownership:row.ownership,status:'published',isDeleted:false,
   contact:{website:row.officialWebsite},gallery:[],dataSourceNote:`Reviewed identity (${row.sourceId}): ${row.rankingSource}.`};
  mock.getCollegeDetail.mockReset().mockResolvedValue({college:p});
  render(await CollegeGalleryPage({params:Promise.resolve({slug:p.slug})}));
  expect(screen.getByRole('img',{name:photo.caption})).toHaveAttribute('src',photo.preview.path);
  expect(screen.getByRole('link',{name:/CC BY-SA 4.0/})).toHaveAttribute('href',photo.licenseUrl);
  expect(screen.getByRole('link',{name:/Reviewed file revision/})).toHaveAttribute('href',photo.filePageRevisionUrl);
  expect(screen.queryByText('No published campus media available')).toBeNull();
  expect(mock.getCollegeDetail).toHaveBeenCalledExactlyOnceWith(p.slug);
  expect(document.querySelectorAll('iframe,video,audio')).toHaveLength(0);
  cleanup();
  mock.getCollegeDetail.mockResolvedValue({college:{...p,dataSourceNote:'Unreviewed',gallery:[{kind:'image',url:photo.preview.path,caption:'Unreviewed local attachment',displayOrder:0}]}});
  render(await CollegeGalleryPage({params:Promise.resolve({slug:p.slug})}));
  expect(screen.queryByRole('img')).toBeNull();
  expect(screen.getByText('No published campus media available')).toBeInTheDocument();
 });
});

describe('cohort7 exact dedicated campus photo on actual gallery page',()=>{
 it('TNAU shows one local CC0 dedication with attribution, no false empty state or extra detail read',async()=>{
  const row=manifest7.rows.find(r=>r.sourceId==='IR-G-U-0485')!,photo=row.photos[0]!;
  const p={_id:'reviewed-profile',slug:'tamil-nadu-agricultural-university-coimbatore',name:row.institutionName,cityName:row.city,stateName:row.state,ownership:row.ownership,status:'published',isDeleted:false,
   contact:{website:row.officialWebsite},gallery:[],dataSourceNote:`Reviewed identity (${row.sourceId}): ${row.rankingSource}.`};
  mock.getCollegeDetail.mockReset().mockResolvedValue({college:p});
  render(await CollegeGalleryPage({params:Promise.resolve({slug:p.slug})}));
  expect(screen.getByRole('img',{name:photo.caption})).toHaveAttribute('src',photo.preview.path);
  expect(screen.getByRole('link',{name:/CC0 1.0/})).toHaveAttribute('href',photo.licenseUrl);
  expect(screen.getByText(/Photograph: SAFISRT/)).toBeVisible();
  expect(screen.getByRole('link',{name:/Reviewed file revision/})).toHaveAttribute('href',photo.filePageRevisionUrl);
  expect(screen.queryByText('No published campus media available')).toBeNull();
  expect(mock.getCollegeDetail).toHaveBeenCalledExactlyOnceWith(p.slug);
  expect(document.querySelectorAll('iframe,video,audio')).toHaveLength(0);
  cleanup();
  mock.getCollegeDetail.mockResolvedValue({college:{...p,dataSourceNote:'Unreviewed',gallery:[{kind:'image',url:photo.preview.path,caption:'Unreviewed local attachment',displayOrder:0}]}});
  render(await CollegeGalleryPage({params:Promise.resolve({slug:p.slug})}));
  expect(screen.queryByRole('img')).toBeNull();
 });
});

describe('cohort8 exact architecture photos on actual gallery page',()=>{
 it.each(manifest8.rows)('shows local attributed photograph for $institutionName and no extra read',async row=>{
  const photo=row.photos[0]!;
  const p={_id:'reviewed-profile',slug:'reviewed-college',name:row.institutionName,cityName:row.city,stateName:row.state,ownership:row.ownership,status:'published',isDeleted:false,
   contact:{website:row.officialWebsite},gallery:[],dataSourceNote:`Reviewed identity (${row.sourceId}): ${row.rankingSource}.`};
  mock.getCollegeDetail.mockReset().mockResolvedValue({college:p});
  render(await CollegeGalleryPage({params:Promise.resolve({slug:p.slug})}));
  expect(screen.getByRole('img',{name:photo.caption})).toHaveAttribute('src',photo.preview.path);
  expect(screen.getByRole('link',{name:/CC BY-SA 4.0/})).toHaveAttribute('href',photo.licenseUrl);
  expect(screen.getByText(new RegExp('Photograph: '+photo.author))).toBeVisible();
  expect(screen.getByRole('link',{name:/Reviewed file revision/})).toHaveAttribute('href',photo.filePageRevisionUrl);
  expect(screen.queryByText('No published campus media available')).toBeNull();
  expect(mock.getCollegeDetail).toHaveBeenCalledExactlyOnceWith(p.slug);
  expect(document.querySelectorAll('iframe,video,audio')).toHaveLength(0);
  cleanup();
  mock.getCollegeDetail.mockResolvedValue({college:{...p,dataSourceNote:'Unreviewed',gallery:[{kind:'image',url:photo.preview.path,caption:'Unreviewed local attachment',displayOrder:0}]}});
  render(await CollegeGalleryPage({params:Promise.resolve({slug:p.slug})}));
  expect(screen.queryByRole('img')).toBeNull();
 });
});

describe('cohort5 official source-only campus media pages',()=>{
 it.each(ranked5.rows)('links genuine issuer media without a claimed local photo for $institutionName',async row=>{
  const p={_id:'reviewed-profile',slug:'reviewed-college',name:row.institutionName,cityName:row.city,stateName:row.state,ownership:row.ownership,status:'published',isDeleted:false,
   contact:{website:row.officialWebsite},gallery:[],dataSourceNote:`Reviewed identity (${row.sourceId}): ${row.rankingSource}.`};
  mock.getCollegeDetail.mockReset().mockResolvedValue({college:p});
  render(await CollegeGalleryPage({params:Promise.resolve({slug:p.slug})}));
  expect(screen.getByRole('heading',{name:row.title})).toBeVisible();
  expect(screen.getByRole('link',{name:/Open institution source/})).toHaveAttribute('href',row.sourceUrl);
  expect(screen.getByRole('link',{name:/Open institution source/})).toHaveAttribute('rel','noopener noreferrer');
  expect(screen.getByText('2026-12-28')).toBeVisible();
  expect(screen.getByText('No editor-uploaded gallery media')).toBeVisible();
  expect(screen.queryByText('No published campus media available')).toBeNull();
  expect(screen.queryByRole('img')).toBeNull();
  expect(document.querySelectorAll('iframe,video,audio')).toHaveLength(0);
  expect(mock.getCollegeDetail).toHaveBeenCalledExactlyOnceWith(p.slug);
  cleanup();
  mock.getCollegeDetail.mockResolvedValue({college:{...p,dataSourceNote:'Unreviewed'}});
  render(await CollegeGalleryPage({params:Promise.resolve({slug:p.slug})}));
  expect(screen.queryByRole('heading',{name:row.title})).toBeNull();
 });
});

describe('cohort6 historical issuer photograph-document pages',()=>{
 it.each(ranked6.rows)('links exact historical issuer PDF page with exact source and independently licensed preview when approved for $institutionName',async row=>{
  const p={_id:'reviewed-profile',slug:'reviewed-college',name:row.institutionName,cityName:row.city,stateName:row.state,ownership:row.ownership,status:'published',isDeleted:false,
   contact:{website:row.officialWebsite},gallery:[],dataSourceNote:`Reviewed identity (${row.sourceId}): ${row.rankingSource}.`};
  mock.getCollegeDetail.mockReset().mockResolvedValue({college:p});
  render(await CollegeGalleryPage({params:Promise.resolve({slug:p.slug})}));
  expect(screen.getByRole('heading',{name:row.title})).toBeVisible();
  expect(screen.getByRole('link',{name:'Open institution source (PDF)'})).toHaveAttribute('href',row.sourceUrl);
  expect(screen.getByRole('link',{name:/Open institution source/})).toHaveAttribute('rel','noopener noreferrer');
  expect(screen.getAllByText('2026-12-28')).toHaveLength(row.sourceId==='IR-O-U-0196'?2:1);
  expect(screen.getByText('No editor-uploaded gallery media')).toBeVisible();
  expect(screen.queryByText('No published campus media available')).toBeNull();
  if(row.sourceId==='IR-O-U-0196'){
   expect(screen.getByRole('img')).toHaveAttribute('src','/media/verified-campus-cohort10/ir-o-u-0196.jpg');
  } else expect(screen.queryByRole('img')).toBeNull();
  expect(document.querySelectorAll('iframe,video,audio')).toHaveLength(0);
  expect(mock.getCollegeDetail).toHaveBeenCalledExactlyOnceWith(p.slug);
  cleanup();
  mock.getCollegeDetail.mockResolvedValue({college:{...p,dataSourceNote:'Unreviewed'}});
  render(await CollegeGalleryPage({params:Promise.resolve({slug:p.slug})}));
  expect(screen.queryByRole('heading',{name:row.title})).toBeNull();
 });
});

describe('cohort7 exact institution website media references',()=>{
 it.each(ranked7.rows)('renders only source link, review scope and date for $institutionName',async row=>{
  const p={_id:'reviewed-profile',slug:'reviewed-college',name:row.institutionName,cityName:row.city,stateName:row.state,ownership:row.ownership,status:'published',isDeleted:false,
   contact:{website:row.officialWebsite},gallery:[],dataSourceNote:`Reviewed identity (${row.sourceId}): ${row.rankingSource}.`};
  mock.getCollegeDetail.mockReset().mockResolvedValue({college:p});
  render(await CollegeGalleryPage({params:Promise.resolve({slug:p.slug})}));
  expect(screen.getByRole('heading',{name:row.title})).toBeVisible();
  expect(screen.getByText(row.sourceScope)).toBeVisible();
  const link=screen.getByRole('link',{name:row.kind==='photo-document'?'Open institution source (PDF)':'Open institution source'});
  expect(link).toHaveAttribute('href',row.sourceUrl);
  expect(link).toHaveAttribute('rel','noopener noreferrer');expect(link).toHaveAttribute('target','_blank');
  expect(screen.getByText('2026-12-28')).toBeVisible();
  expect(screen.getByText('No editor-uploaded gallery media')).toBeVisible();
  expect(screen.queryByText('No published campus media available')).toBeNull();
  expect(screen.queryByRole('img')).toBeNull();
  expect(document.querySelectorAll('iframe,video,audio')).toHaveLength(0);
  expect(mock.getCollegeDetail).toHaveBeenCalledExactlyOnceWith(p.slug);
  cleanup();
  mock.getCollegeDetail.mockResolvedValue({college:{...p,dataSourceNote:'Unreviewed'}});
  render(await CollegeGalleryPage({params:Promise.resolve({slug:p.slug})}));
  expect(screen.queryByRole('heading',{name:row.title})).toBeNull();
 });
});

describe('cohort8 exact historical issuer document media links',()=>{
 it.each(ranked8.rows)('renders only exact issuer photo-document reference for $institutionName',async row=>{
  const p={_id:'reviewed-profile',slug:'reviewed-college',name:row.institutionName,cityName:row.city,stateName:row.state,ownership:row.ownership,status:'published',isDeleted:false,
   contact:{website:row.officialWebsite},gallery:[],dataSourceNote:`Reviewed identity (${row.sourceId}): ${row.rankingSource}.`};
  mock.getCollegeDetail.mockReset().mockResolvedValue({college:p});
  render(await CollegeGalleryPage({params:Promise.resolve({slug:p.slug})}));
  expect(screen.getByRole('heading',{name:row.title})).toBeVisible();
  expect(screen.getByText(row.sourceScope)).toBeVisible();
  const link=screen.getByRole('link',{name:'Open institution source (PDF)'});
  expect(link).toHaveAttribute('href',row.sourceUrl);
  expect(link).toHaveAttribute('rel','noopener noreferrer');expect(link).toHaveAttribute('target','_blank');
  expect(screen.getByText('2026-12-28')).toBeVisible();
  expect(screen.getByText('No editor-uploaded gallery media')).toBeVisible();
  expect(screen.queryByText('No published campus media available')).toBeNull();
  expect(screen.queryByRole('img')).toBeNull();
  expect(document.querySelectorAll('iframe,video,audio')).toHaveLength(0);
  expect(mock.getCollegeDetail).toHaveBeenCalledExactlyOnceWith(p.slug);
  cleanup();
  mock.getCollegeDetail.mockResolvedValue({college:{...p,dataSourceNote:'Unreviewed'}});
  render(await CollegeGalleryPage({params:Promise.resolve({slug:p.slug})}));
  expect(screen.queryByRole('heading',{name:row.title})).toBeNull();
 });
});

describe('cohort9 exact historic campus photo-document media references',()=>{
 it.each(ranked9.rows)('renders exact historical issuer link without local photograph for $institutionName',async row=>{
  const p={_id:'reviewed-profile',slug:'reviewed-college',name:row.institutionName,cityName:row.city,stateName:row.state,ownership:row.ownership,status:'published',isDeleted:false,
   contact:{website:row.officialWebsite},gallery:[],dataSourceNote:`Reviewed identity (${row.sourceId}): ${row.rankingSource}.`};
  mock.getCollegeDetail.mockReset().mockResolvedValue({college:p});
  render(await CollegeGalleryPage({params:Promise.resolve({slug:p.slug})}));
  expect(screen.getByRole('heading',{name:row.title})).toBeVisible();
  expect(screen.getByText(row.sourceScope)).toBeVisible();
  const link=screen.getByRole('link',{name:'Open institution source (PDF)'});
  expect(link).toHaveAttribute('href',row.sourceUrl);
  expect(link).toHaveAttribute('rel','noopener noreferrer');expect(link).toHaveAttribute('target','_blank');
  expect(screen.getByText('2026-12-28')).toBeVisible();
  expect(screen.getByText('No editor-uploaded gallery media')).toBeVisible();
  expect(screen.queryByText('No published campus media available')).toBeNull();
  expect(screen.queryByRole('img')).toBeNull();
  expect(document.querySelectorAll('iframe,video,audio')).toHaveLength(0);
  expect(mock.getCollegeDetail).toHaveBeenCalledExactlyOnceWith(p.slug);
  cleanup();
  mock.getCollegeDetail.mockResolvedValue({college:{...p,dataSourceNote:'Unreviewed'}});
  render(await CollegeGalleryPage({params:Promise.resolve({slug:p.slug})}));
  expect(screen.queryByRole('heading',{name:row.title})).toBeNull();
 });
});

describe('cohort9 exact licensed historical photos on actual gallery',()=>{
 it.each(manifest9.rows)('renders one attributed local photo for $institutionName without false empty media label',async row=>{
  const p={_id:'reviewed-profile',slug:'reviewed-college',name:row.institutionName,cityName:row.city,stateName:row.state,ownership:row.ownership,status:'published',isDeleted:false,
   contact:{website:row.officialWebsite},gallery:[],dataSourceNote:`Reviewed identity (${row.sourceId}): ${row.rankingSource}.`};
  const photo=row.photos[0]!;
  mock.getCollegeDetail.mockReset().mockResolvedValue({college:p});
  render(await CollegeGalleryPage({params:Promise.resolve({slug:p.slug})}));
  const img=screen.getByRole('img',{name:photo.caption});
  expect(img).toHaveAttribute('src',photo.preview.path);expect(img).toHaveAttribute('loading','lazy');
  expect(screen.getByText(new RegExp(photo.author))).toBeVisible();
  expect(screen.getByRole('link',{name:photo.license+' (opens in a new tab)'})).toHaveAttribute('href',photo.licenseUrl);
  expect(screen.getByRole('link',{name:/View original file and attribution/})).toHaveAttribute('href',photo.sourceUrl);
  expect(screen.getByRole('link',{name:/Reviewed file revision/})).toHaveAttribute('href',photo.filePageRevisionUrl);
  expect(screen.getByText(/Wikimedia Commons resized preview, stored unchanged/)).toBeVisible();
  expect(screen.getByText('No editor-uploaded gallery media')).toBeVisible();
  expect(screen.queryByText('No published campus media available')).toBeNull();
  expect(screen.getAllByRole('img')).toHaveLength(1);expect(document.querySelectorAll('iframe,video,audio')).toHaveLength(0);
  expect(mock.getCollegeDetail).toHaveBeenCalledExactlyOnceWith(p.slug);
  cleanup();
  mock.getCollegeDetail.mockResolvedValue({college:{...p,dataSourceNote:'Unreviewed'}});
  render(await CollegeGalleryPage({params:Promise.resolve({slug:p.slug})}));
  expect(screen.queryByRole('img',{name:photo.caption})).toBeNull();
 });
});
