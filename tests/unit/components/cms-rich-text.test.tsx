import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { RichText, FaqAccordion } from '@/components/shared/content-blocks';

describe('persisted CMS HTML render guard', () => {
    it('sanitizes legacy stored page markup at the actual HTML sink', () => {
        const html = renderToStaticMarkup(<RichText html={'<h2 id="eligibility">Eligibility</h2><p onclick="alert(1)">Read source</p><a href="https://official.edu">Official</a><script>secret()</script><iframe src="https://evil.test"></iframe><img onerror="alert(1)" src="bad">'} />);
        expect(html).toContain('id="eligibility"');
        expect(html).toContain('https://official.edu');
        expect(html).not.toMatch(/onclick|onerror|script>|iframe|evil\.test|secret\(\)/);
    });

    it('protects existing inline FAQs and retains editorial text', () => {
        const html = renderToStaticMarkup(<FaqAccordion faqs={[{ question: 'Question', answer: '<p>Answer</p><a href="data:text/html,x">No</a><script>bad()</script>' }]} />);
        expect(html).toContain('Answer');
        expect(html).not.toMatch(/data:text\/html|bad\(\)/);
    });
});
