// @vitest-environment jsdom
import { render,screen } from '@testing-library/react';
import { beforeEach,describe,expect,it,vi } from 'vitest';
import CounsellorProfile from '@/app/(public)/counsellors/[slug]/page';
import BookCounselling from '@/app/(public)/filtered/book-counselling/page';
import CounsellingPage from '@/app/(public)/counselling/page';
const mocks=vi.hoisted(()=>({profile:vi.fn(),slots:vi.fn(),options:vi.fn(),directory:vi.fn()}));
vi.mock('@/services/counselling-public.service',()=>({getCounsellor:mocks.profile,getPreferredCounsellor:mocks.profile,getAvailableSlots:mocks.slots,getCounsellorDirectory:mocks.directory}));
vi.mock('@/services/public-layout.service',()=>({getLayoutSettings:async()=>({'legal.consentText':'Consent','contact.phone':''})}));
vi.mock('@/services/settings.service',()=>({readString:(data:Record<string,string>,key:string,defaultValue:string)=>data[key]??defaultValue}));
vi.mock('@/services/course-options.service',()=>({getLeadFormOptions:mocks.options}));
vi.mock('@/db/repositories/content.repository',()=>({listFaqs:async()=>[]}));
vi.mock('@/components/counselling/booking-form',()=>({
    BookingForm:({sessionModes}:{sessionModes?:string[]})=><form aria-label="Named booking form">{sessionModes?.join(',')}</form>,
    ReferredBookingForm:({counsellorSlug}:{counsellorSlug?:string})=><form aria-label={counsellorSlug?'Named booking form':'General booking form'}/>,
}));
vi.mock('next/navigation',()=>({usePathname:()=>'/counsellors',notFound:()=>{throw Error('missing');},useRouter:()=>({prefetch:vi.fn(),push:vi.fn()})}));
const base={_id:'profile',slug:'example',name:'Example counsellor',status:'active',isDeleted:false,isAcceptingLeads:true,sessionModes:['Phone Call'],freeSessionMinutes:30,languages:[],specializations:[],qualifications:[],rating:{average:5,count:0}};
beforeEach(()=>{mocks.profile.mockReset().mockResolvedValue(base);mocks.slots.mockReset().mockResolvedValue([]);mocks.options.mockReset().mockResolvedValue({courses:[],states:[]});mocks.directory.mockReset().mockResolvedValue([base]);});
describe('named counsellor profile and booking journey',()=>{
    it('does not load slots or collect contact details for a nonaccepting profile',async()=>{
        mocks.profile.mockResolvedValue({...base,isAcceptingLeads:false});
        render(await CounsellorProfile({params:Promise.resolve({slug:'example'})}));
        expect(screen.getByText(/not currently accepting named requests/)).toBeInTheDocument();
        expect(screen.queryByRole('form',{name:'Named booking form'})).not.toBeInTheDocument();
        expect(mocks.slots).not.toHaveBeenCalled();expect(mocks.options).not.toHaveBeenCalled();
        expect(screen.getByRole('link',{name:'Start a general request'})).toHaveAttribute('href','/book-counselling');
        expect(screen.getByText('No recorded ratings')).toBeInTheDocument();
    });
    it('does not infer a supported mode or available time, and only renders exact supported named options',async()=>{
        mocks.profile.mockResolvedValue({...base,sessionModes:[]});
        const {unmount}=render(await CounsellorProfile({params:Promise.resolve({slug:'example'})}));
        expect(screen.getByText(/supported request mode or session duration could not be confirmed/)).toBeInTheDocument();
        expect(screen.queryByRole('form',{name:'Named booking form'})).not.toBeInTheDocument();
        expect(mocks.slots).not.toHaveBeenCalled();
        unmount();
        mocks.profile.mockResolvedValue(base);
        const empty=render(await CounsellorProfile({params:Promise.resolve({slug:'example'})}));
        expect(screen.getByText(/No future preference times could be confirmed/)).toBeInTheDocument();
        expect(screen.queryByRole('form',{name:'Named booking form'})).not.toBeInTheDocument();
        expect(mocks.options).not.toHaveBeenCalled();
        empty.unmount();
        mocks.slots.mockResolvedValue([{iso:'2027-01-01T10:00:00Z',label:'3:30 PM',dayLabel:'Fri, 01 Jan'}]);
        render(await CounsellorProfile({params:Promise.resolve({slug:'example'})}));
        expect(screen.getByRole('form',{name:'Named booking form'})).toHaveTextContent('Phone Call');
    });
    it('invalid repeated preference is never loaded or silently substituted, and general fallback preserves public referral context',async()=>{
        render(await BookCounselling({searchParams:Promise.resolve({counsellor:['example','other'],college:'iit-delhi',type:'college'})}));
        expect(mocks.profile).not.toHaveBeenCalled();
        expect(mocks.options).not.toHaveBeenCalled();
        expect(screen.queryByRole('form')).not.toBeInTheDocument();
        expect(screen.getByRole('link',{name:'Start a general request'})).toHaveAttribute('href','/book-counselling?type=college&college=iit-delhi');
    });
    it('no requestable time offers explicit retry or general fallback; a normal general request still works',async()=>{
        const {unmount}=render(await BookCounselling({searchParams:Promise.resolve({counsellor:'example',course:'mba'})}));
        expect(screen.getByText(/No future preference times could be confirmed/)).toBeInTheDocument();
        expect(screen.getByRole('link',{name:'Refresh preferences'})).toHaveAttribute('href','/book-counselling?course=mba&counsellor=example');
        expect(screen.queryByRole('form')).not.toBeInTheDocument();
        unmount();
        render(await BookCounselling({searchParams:Promise.resolve({})}));
        expect(screen.getByRole('form',{name:'General booking form'})).toBeInTheDocument();
    });
    it('counselling overview says confirmation is separate, not guaranteed appointment or response time',async()=>{
        render(await CounsellingPage());
        expect(screen.getByText(/A request is not a reserved appointment/)).toBeInTheDocument();
        expect(screen.queryByText(/call back within a few hours/)).not.toBeInTheDocument();
        expect(screen.queryByText(/30-minute one-to-one session is confirmed/)).not.toBeInTheDocument();
    });
});
