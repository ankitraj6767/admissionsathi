// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { DataNotice } from '@/components/shared/content-blocks';

afterEach(cleanup);
describe('source provenance notice layout',()=>{
    it('allows long unbroken URLs to wrap without shortening or hiding evidence',()=>{
        const note='Identity and website reviewed; NIRF 2025 Engineering rank #1 (IR-E-U-0456), https://www.nirfindia.org/Rankings/2025/EngineeringRanking.html. Ownership: https://www.education.gov.in/sites/upload_files/mhrd/files/upload_document/'+ 'REPORTED-SOURCE-'.repeat(14)+'.pdf';
        const {container}=render(<DataNotice className="mt-4" note={note}/>);
        const notice=screen.getByText(note);
        expect(notice.tagName).toBe('P');
        expect(notice).toHaveTextContent(note);
        expect(notice).toHaveClass('min-w-0','[overflow-wrap:anywhere]','mt-4');
        expect(notice).not.toHaveClass('truncate','overflow-hidden');
        expect(container.querySelectorAll('a')).toHaveLength(0);
    });
    it('does not render placeholder provenance when a note is missing',()=>{
        const {container}=render(<DataNotice/>);
        expect(container).toBeEmptyDOMElement();
    });
});
