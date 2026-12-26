import { renderToStaticMarkup } from 'react-dom/server';
import { describe,expect,it,vi } from 'vitest';
const mocks=vi.hoisted(()=>({settings:vi.fn()}));
vi.mock('@/services/public-layout.service',()=>({getLayoutSettings:mocks.settings}));
vi.mock('@/components/forms/contact-form',()=>({ContactForm:()=> <div>Fixture contact form</div>}));
vi.mock('@/services/settings.service',()=>({readString:(settings:Record<string,unknown>,key:string,fallback='')=>typeof settings[key]==='string'&&settings[key]?settings[key]:fallback}));
import ContactPage from '@/app/(public)/contact/page';
describe('public contact page explicit channels',()=>{
    it('generates safe phone/mailbox links, never substitutes phone for absent WhatsApp',async()=>{
        mocks.settings.mockResolvedValue({'contact.phone':'+91 (11) 2659-1234 ext 23','contact.email':'support+admissions@college.edu','contact.whatsappNumber':''});
        const html=renderToStaticMarkup(await ContactPage());
        expect(html).toContain('href="tel:+911126591234;ext=23"');
        expect(html).toContain('href="mailto:support%2Badmissions@college.edu"');
        expect(html).not.toContain('wa.me/');expect(html).toContain('Fixture contact form');
    });
    it('offers only an explicit valid international WhatsApp and suppresses malformed channels',async()=>{
        mocks.settings.mockResolvedValue({'contact.phone':'*123#','contact.email':'support@college.edu?bcc=private','contact.whatsappNumber':'+91 98765 43210'});
        const html=renderToStaticMarkup(await ContactPage());
        expect(html).toContain('href="https://wa.me/919876543210"');
        expect(html).not.toContain('bcc=private');expect(html).not.toContain('tel:*123');
    });
});
