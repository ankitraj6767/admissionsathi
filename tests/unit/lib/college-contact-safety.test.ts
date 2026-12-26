import { describe,expect,it } from 'vitest';
import { safeCollegePhone,safeCollegeMailbox,safeCollegeWebsite,publicCollegeContact } from '@/lib/college-contact-safety';
import { validateCollegeContactMutation } from '@/lib/admin/college-contact-mutation';
describe('safe recorded college contacts',()=>{
    it('serializes a single actual dial string with Indian/international/landline/tollfree formatting and a generated explicit extension',()=>{
        for(const [input,href] of [
            ['+91 (11) 2659-1234','tel:+911126591234'],['011 2659 1234','tel:01126591234'],
            ['1800-123-4567','tel:18001234567'],['+1 (212) 555-1234 ext. 123','tel:+12125551234;ext=123'],
            ['98765 43210','tel:9876543210'],
        ])expect(safeCollegePhone(input)).toEqual({display:input,href});
        for(const invalid of ['*123#','9876500000,123','9876500000;ext=1','9876500000p9','9876500000 / 9123456789','9876500 9123456','+91(0)1126591234','+91 (11 26591234','1234','tel:+911234567890','9876500000\n1234'])expect(safeCollegePhone(invalid),invalid).toBeNull();
    });
    it('serializes one mailbox, no multiple recipients/headers or encoded parameter injection',()=>{
        expect(safeCollegeMailbox('Admissions.Office+ug@college.edu')).toEqual({display:'Admissions.Office+ug@college.edu',href:'mailto:Admissions.Office%2Bug@college.edu'});
        expect(safeCollegeMailbox("o'connor@college.edu")?.href).toBe("mailto:o'connor@college.edu");
        for(const invalid of ['a@college.edu?bcc=other@college.edu','a@college.edu,b@college.edu','a@college.edu;b@college.edu','a%0d%0a@college.edu','a\r\n@college.edu','mailto:a@college.edu','a@college.edu#body','a@college.edu?subject=x','a@localhost','a@fake.invalid'])expect(safeCollegeMailbox(invalid),invalid).toBeNull();
    });
    it('retains a credential-free public recorded HTTP website but removes private signed/query/fragment and internal destinations',()=>{
        for(const url of ['https://college.edu/notice.pdf#page=1','http://college.edu/admissions','https://college.edu'])expect(safeCollegeWebsite(url)).toBe(url);
        for(const url of ['https://name:pass@college.edu','javascript:alert(1)','https://college.edu?token=private','http://college.edu#?access_token=private','https://college.edu/file?sig=private','https://127.0.0.1/','http://college.edu:8080','https://example.invalid'])expect(safeCollegeWebsite(url),url).toBeNull();
        expect(publicCollegeContact({phone:'*123#',email:'a@college.edu?bcc=b@college.edu',website:'http://college.edu/notice',admissionPhone:'011 2659 1234',extraPrivate:'not public'})).toEqual({website:'http://college.edu/notice',admissionPhone:'011 2659 1234'});
    });
    it('validates changed only: legacy malformed values are left untouched, explicit clears and valid replacements allowed',()=>{
        const existing={contact:{phone:'*123#',email:'a@college.edu?bcc=other',website:'https://college.edu?token=private'}};
        const same={'contact.phone':existing.contact.phone,'contact.email':existing.contact.email,'contact.website':existing.contact.website};
        validateCollegeContactMutation(existing,same);expect(same).toEqual({});
        const clear={'contact.phone':undefined};validateCollegeContactMutation(existing,clear);expect(Object.hasOwn(clear,'contact.phone')).toBe(true);
        const valid={'contact.website':'college.edu','contact.email':'admissions@college.edu'};
        validateCollegeContactMutation(existing,valid);expect(valid['contact.website']).toBe('https://college.edu');
        for(const patch of [{'contact.phone':'*456#'},{'contact.email':'a@college.edu?body=x'},{'contact.website':'https://college.edu?sid=private'}])expect(()=>validateCollegeContactMutation(existing,patch)).toThrow();
    });
});
