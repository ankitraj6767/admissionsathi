// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StickyCta } from '@/components/homepage/sticky-cta';
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }));
vi.mock('@/components/ui/intent-link', () => ({ IntentLink: ({href,children}: {href: string;children: React.ReactNode}) => <a href={href}>{children}</a> }));
const props = {
    heading:'Counselling shortcut', description:'Request support', ctaLabel:'Request a counselling session', ctaUrl:'/book-counselling',
    phone:'+91 91234 56789', whatsappUrl:'https://wa.me/919123456789', showCall:true, showWhatsapp:true,
    callLabel:'Call now', whatsappLabel:'WhatsApp', whatsappSubLabel:'Chat',
};

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('sticky counselling accessibility', () => {
    it('keeps real channels available and collapses/restores them without losing toggle focus', async () => {
        const user = userEvent.setup();
        render(<StickyCta {...props} />);
        const toggle = screen.getByRole('button', {name:'Show counselling shortcuts'});
        expect(toggle).toHaveAttribute('aria-expanded','false');
        await user.click(toggle);
        expect(screen.getByRole('link', { name: /Call now/ })).toHaveAttribute('href','tel:+919123456789');
        expect(screen.getByRole('link', { name: /WhatsApp/ })).toHaveAttribute('href','https://wa.me/919123456789');
        expect(toggle).toHaveAttribute('aria-expanded','true');
        await user.click(toggle);
        expect(toggle).toHaveFocus();
        expect(toggle).toHaveAttribute('aria-expanded','false');
        expect(screen.queryByRole('link',{name:'Request a counselling session'})).toBeNull();
        await user.click(toggle);
        expect(toggle).toHaveFocus();
        expect(screen.getByRole('link',{name:'Request a counselling session'})).toBeInTheDocument();
    });

    it('falls back to truthful booking action and suppresses unsafe admin destinations', async () => {
        render(<StickyCta {...props} ctaUrl="javascript:alert(1)" whatsappUrl="/\nevil.example" />);
        await userEvent.click(screen.getByRole('button',{name:'Show counselling shortcuts'}));
        expect(screen.getByRole('link',{name:'Request counselling'})).toHaveAttribute('href','/book-counselling');
        expect(screen.queryByRole('link',{name:/WhatsApp/})).toBeNull();
    });
    it('gives the visible inline callback form priority over the floating CTA', () => {
        let notify: (entries: {isIntersecting:boolean}[]) => void = () => {};
        vi.stubGlobal('IntersectionObserver', class {
            constructor(callback: typeof notify) { notify = callback; }
            observe = vi.fn();
            disconnect = vi.fn();
        });
        const {container} = render(<><div data-home-callback-form><button>Inline callback</button></div><StickyCta {...props} /></>);
        expect(screen.getByRole('region', {name:'Counselling call to action'})).toBeVisible();
        act(() => notify([{isIntersecting:true}]));
        expect(screen.queryByRole('region', {name:'Counselling call to action'})).toBeNull();
        expect(container.querySelector('[data-home-sticky-cta]')).toHaveAttribute('hidden');
        expect(screen.getByRole('button',{name:'Inline callback'})).toBeVisible();
        act(() => notify([{isIntersecting:false}]));
        expect(screen.getByRole('button',{name:'Show counselling shortcuts'})).toBeVisible();
    });
});
