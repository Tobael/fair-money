import { afterEach, expect, it, vi } from 'vitest';
import { onQuickActions } from './BrowserShortcuts';

afterEach(() => vi.unstubAllGlobals());

function setup(dialogOpen = false) {
    const target = Object.assign(new EventTarget(), { querySelector: () => dialogOpen });
    vi.stubGlobal('document', target);
    const toggle = vi.fn();
    const unsubscribe = onQuickActions(toggle);
    function press(keys: Partial<KeyboardEvent>) {
        const event = Object.assign(new Event('keydown', { cancelable: true }), { key: 'k' }, keys);
        target.dispatchEvent(event);
        return event.defaultPrevented;
    }
    return { press, toggle, unsubscribe };
}

it('handles Ctrl+K and Cmd+K while mounted', () => {
    const { press, toggle, unsubscribe } = setup();
    expect(press({ ctrlKey: true })).toBe(true);
    expect(press({ metaKey: true, key: 'K' })).toBe(true);
    unsubscribe();
    expect(press({ ctrlKey: true })).toBe(false);
    expect(toggle).toHaveBeenCalledTimes(2);
});

it('leaves normal typing, composition and other shortcuts alone', () => {
    const { press, toggle } = setup();
    expect(press({})).toBe(false);
    for (const modifier of [{ key: 'p' }, { altKey: true }, { shiftKey: true }, { repeat: true }, { isComposing: true }]) {
        expect(press({ ctrlKey: true, ...modifier })).toBe(false);
    }
    expect(toggle).not.toHaveBeenCalled();
});

it('does not open over a confirmation dialog', () => {
    const { press, toggle } = setup(true);
    expect(press({ metaKey: true })).toBe(false);
    expect(toggle).not.toHaveBeenCalled();
});
