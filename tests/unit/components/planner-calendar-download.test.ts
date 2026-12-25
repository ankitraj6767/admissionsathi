// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { createPlan } from '@/lib/admission-planner';
import { downloadPlannerCalendar } from '@/lib/planner-calendar';

describe('local calendar download', () => {
    it('creates and releases a local calendar object URL without navigating or sending information', () => {
        const originalCreate = Object.getOwnPropertyDescriptor(URL, 'createObjectURL');
        const originalRevoke = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL');
        const create = vi.fn((_blob: Blob) => 'blob:local-calendar');
        const revoke = vi.fn();
        const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
        vi.useFakeTimers();
        Object.defineProperty(URL, 'createObjectURL', { value: create, configurable: true });
        Object.defineProperty(URL, 'revokeObjectURL', { value: revoke, configurable: true });
        try {
            downloadPlannerCalendar([]);
            expect(create).not.toHaveBeenCalled();
            const plan = createPlan({ college: 'Personal college', programme: '', targetDate: '2028-02-29' }, 'my-target');
            downloadPlannerCalendar([plan]);
            expect(create).toHaveBeenCalledTimes(1);
            const blob = create.mock.calls[0][0];
            expect(blob.type).toBe('text/calendar;charset=utf-8');
            expect(click).toHaveBeenCalledTimes(1);
            expect((click.mock.instances[0] as HTMLAnchorElement).download).toBe('admission-sathi-personal-targets.ics');
            expect(document.querySelector('a[download="admission-sathi-personal-targets.ics"]')).toBeNull();
            vi.advanceTimersByTime(1000);
            expect(revoke).toHaveBeenCalledWith('blob:local-calendar');
        } finally {
            if (originalCreate) Object.defineProperty(URL, 'createObjectURL', originalCreate);
            else Reflect.deleteProperty(URL, 'createObjectURL');
            if (originalRevoke) Object.defineProperty(URL, 'revokeObjectURL', originalRevoke);
            else Reflect.deleteProperty(URL, 'revokeObjectURL');
            click.mockRestore();
            vi.useRealTimers();
        }
    });
});
