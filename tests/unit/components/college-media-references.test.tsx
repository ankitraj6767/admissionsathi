// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import manifest from '../../../data/verified/institution-media-references-1.json';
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
