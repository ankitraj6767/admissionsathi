// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useDirectoryNavigation } from '@/hooks/use-directory-navigation';

const push = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

function Directory({ href }: { href: string }) {
    return (
        <div onClick={useDirectoryNavigation()}>
            <a href={href}><span>Local</span></a>
            <a href="//example.org/">External</a>
            <a href="/download" download>Download</a>
            <a href="/news" target="_blank">New tab</a>
        </div>
    );
}

it('handles ordinary local clicks once and preserves native browser actions', () => {
    const { container } = render(<Directory href="/courses?level=ug#results" />);
    // Observe the router's decision before preventing jsdom's native navigation.
    const handled: boolean[] = [];
    container.addEventListener('click', (event) => {
        handled.push(event.defaultPrevented);
        event.preventDefault();
    });
    const local = screen.getByText('Local');
    fireEvent.click(local);
    expect(handled.pop()).toBe(true);
    expect(push).toHaveBeenCalledExactlyOnceWith('/courses?level=ug#results');
    for (const options of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { button: 1 }]) {
        fireEvent.click(local, options);
        expect(handled.pop()).toBe(false);
    }
    for (const label of ['External', 'Download', 'New tab']) {
        fireEvent.click(screen.getByText(label));
        expect(handled.pop()).toBe(false);
    }
    expect(push).toHaveBeenCalledTimes(1);
});
