// @vitest-environment jsdom
import { describe,expect,it } from 'vitest';
import { render,screen } from '@testing-library/react';
import manifest from '../../../data/verified/institution-contact-evidence-1.json';
import { validateInstitutionContactEvidence } from '@/lib/institution-contact-evidence';
import { InstitutionAdmissionContacts } from '@/components/colleges/institution-admission-contacts';
const rows=validateInstitutionContactEvidence(manifest).rows;
describe('official admission contacts UI',()=>{
    it('renders CMC separate scoped office mailboxes with sources and no patient contact claim',()=>{
        render(<InstitutionAdmissionContacts rows={rows.filter(r=>r.sourceId==='IR-D-C-45654')}/>);
        expect(screen.getByText('Registrar, Christian Medical College')).toBeTruthy();
        expect(screen.getByText('Registrar, College of Nursing')).toBeTruthy();
        expect(screen.getByRole('link',{name:'registrarcon@cmcvellore.ac.in'}).getAttribute('href')).toBe('mailto:registrarcon@cmcvellore.ac.in');
        expect(screen.getByRole('link',{name:'+914162284255'}).getAttribute('href')).toBe('tel:+914162284255');
        expect(screen.getAllByRole('link',{name:/Check official contact source/})).toHaveLength(2);
    });
    it('omits missing communication channels and unmatched profiles',()=>{
        const {rerender}=render(<InstitutionAdmissionContacts rows={rows.filter(r=>r.sourceId==='IR-L-U-0111')}/>);
        expect(screen.getByRole('link',{name:'01128034257'})).toBeTruthy();
        expect(screen.queryByText('Office email')).toBeNull();
        rerender(<InstitutionAdmissionContacts rows={[]}/>);
        expect(screen.queryByText('Official admissions office contacts')).toBeNull();
    });
});
