// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AnswerBody, AnswerProvenance, SourceList } from '@/components/ai/assistant-chat';

describe('AI citation renderer', () => {
    it('never renders HTML, fabricated, protocol-relative or query-bearing markdown destinations as links', () => {
        const { container } = render(<AnswerBody id="a" content={[
            '- **[Actual college](/colleges/iit-bombay)**',
            '[External](//evil.test) [Slash backslash](/\\evil.test) [Invented](/colleges/fake)',
            '[Private](/dashboard/profile) [Redirect](/contact?next=//evil.test)',
            '<img src=x onerror=alert(1)> [Help](/book-counselling)',
        ].join('\n')} links sources={[{ label: 'IIT', url: '/colleges/iit-bombay' }]} />);
        expect(screen.getByRole('link', { name: 'Actual college' })).toHaveAttribute('href', '/colleges/iit-bombay');
        expect(screen.getByRole('link', { name: 'Help' })).toHaveAttribute('href', '/book-counselling');
        expect(screen.getAllByRole('link')).toHaveLength(2);
        expect(container.querySelector('img')).toBeNull();
        expect(screen.getByText('Invented')).toBeInTheDocument();
    });
    it('does not activate links while answer is streaming', () => {
        render(<AnswerBody id="b" content="[Help](/book-counselling)" links={false} />);
        expect(screen.queryByRole('link')).toBeNull();
    });
    it('labels model without evidence and source-only fallbacks explicitly', () => {
        render(<><AnswerProvenance mode="general-model" /><AnswerProvenance mode="source-fallback" /></>);
        expect(screen.getByText('General model guidance · no matched source')).toBeInTheDocument();
        expect(screen.getByText('Source-based fallback · no live model answer')).toBeInTheDocument();
    });
    it('source chips do not duplicate or expose unsafe anchors', () => {
        render(<SourceList message={{ id: 'x', role: 'assistant', content: 'Answer', streaming: false, sources: [
            { label: 'Guide', url: '/historical-admission-ranks' },
            { label: 'Duplicate', url: '/historical-admission-ranks' },
            { label: 'Unsafe', url: '//evil.test' },
        ] }} />);
        expect(screen.getAllByRole('link')).toHaveLength(1);
        expect(screen.getByRole('link', { name: 'Guide' })).toHaveAttribute('href', '/historical-admission-ranks');
    });
});
