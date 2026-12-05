import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { KeyboardKeyInputService, getPressedKey } from '@/shared/services/hotkeys/KeyboardKeyInputService';
import { HOT_KEYS, NativeHotKeysService, isHotKeyPressed } from '@/shared/services/hotkeys/NativeHotKeysService';
import { operatingSystemService } from '@/shared/services/hotkeys/OperatingSystemService';
import type { HotKeyId } from '@/shared/services/hotkeys/NativeHotKeysService.types';

const key = (init: Partial<Record<string, unknown>>) =>
	({ key: 'j', code: 'KeyJ', ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, repeat: false, isComposing: false, keyCode: 74, target: null, ...init }) as unknown as KeyboardEvent;

const MODIFIED = [{ metaKey: true }, { ctrlKey: true }, { altKey: true }, { shiftKey: true }, { repeat: true }, { isComposing: true }, { keyCode: 229 }];

class FakeHTMLElement {
	isContentEditable = false;
	tagName: string;
	constructor(tagName: string) {
		this.tagName = tagName;
	}
}

/** a window with only keydown listeners, in capture order then bubble order */
const fakeWindow = () => {
	const listeners: { listener: (event: KeyboardEvent) => void; capture: boolean }[] = [];
	const window = {
		getSelection: () => ({ toString: () => '' }),
		addEventListener: (_type: string, listener: (event: KeyboardEvent) => void, capture: boolean) => listeners.push({ listener, capture }),
		removeEventListener: (_type: string, listener: (event: KeyboardEvent) => void) => {
			listeners.splice(listeners.findIndex((entry) => entry.listener === listener), 1);
		},
	};
	const press = (init: Partial<Record<string, unknown>>) => {
		let stopped = false;
		const event = { ...key(init), defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() { stopped = true; } };
		for (const phase of [true, false]) {
			for (const { listener } of listeners.filter((entry) => entry.capture === phase)) {
				if (!stopped) listener(event as unknown as KeyboardEvent);
			}
		}
		return event;
	};
	return { window, press };
};

describe('getPressedKey', () => {
	const letters = [['J', 'j', 'KeyJ'], ['B', 'b', 'KeyB'], ['S', 's', 'KeyS'], ['C', 'c', 'KeyC'], ['V', 'v', 'KeyV'], ['D', 'd', 'KeyD'], ['Z', 'z', 'KeyZ']] as const;

	it.each(letters)('finds %s from the letter, Caps Lock, and the code on a Cyrillic layout', (name, letter, code) => {
		expect(getPressedKey(key({ key: letter, code }))).toBe(name);
		expect(getPressedKey(key({ key: letter.toUpperCase(), code }))).toBe(name);
		expect(getPressedKey(key({ key: 'о', code }))).toBe(name);
	});

	it('finds the key whatever modifiers are held', () => {
		expect(getPressedKey(key({ key: 'z', code: 'KeyZ', metaKey: true, shiftKey: true }))).toBe('Z');
	});

	it('maps Delete and Backspace to Delete, Escape to Escape, and anything else to null', () => {
		expect(getPressedKey(key({ key: 'Delete', code: 'Delete' }))).toBe('Delete');
		expect(getPressedKey(key({ key: 'Backspace', code: 'Backspace' }))).toBe('Delete');
		expect(getPressedKey(key({ key: 'Escape', code: 'Escape' }))).toBe('Escape');
		expect(getPressedKey(key({ key: 'x', code: 'KeyX' }))).toBeNull();
	});
});

describe('isHotKeyPressed', () => {
	const cases: [HotKeyId, Partial<Record<string, unknown>>][] = [
		['undo', { key: 'z', code: 'KeyZ', metaKey: true }],
		['redo', { key: 'z', code: 'KeyZ', ctrlKey: true, shiftKey: true }],
		['copy', { key: 'c', code: 'KeyC', metaKey: true }],
		['paste', { key: 'v', code: 'KeyV', ctrlKey: true }],
		['duplicate', { key: 'd', code: 'KeyD', metaKey: true }],
	];

	beforeEach(() => vi.stubGlobal('window', fakeWindow().window));
	afterEach(() => vi.unstubAllGlobals());

	it.each(cases)('%s matches its Cmd/Ctrl combination and nothing else', (id, init) => {
		expect(isHotKeyPressed(key(init), id)).toBe(true);
		const matched = (Object.keys(HOT_KEYS) as HotKeyId[]).filter((other) => isHotKeyPressed(key(init), other));
		expect(matched).toEqual([id]);
		expect(isHotKeyPressed(key({ ...init, metaKey: false, ctrlKey: false }), id)).toBe(false);
		expect(isHotKeyPressed(key({ ...init, altKey: true }), id)).toBe(false);
	});

	it('lets undo repeat but not copy, paste or duplicate', () => {
		expect(isHotKeyPressed(key({ key: 'z', code: 'KeyZ', metaKey: true, repeat: true }), 'undo')).toBe(true);
		expect(isHotKeyPressed(key({ key: 'd', code: 'KeyD', metaKey: true, repeat: true }), 'duplicate')).toBe(false);
	});

	it('leaves copy to the browser while page text is selected', () => {
		vi.stubGlobal('window', { getSelection: () => ({ toString: () => 'text' }) });
		expect(isHotKeyPressed(key({ key: 'c', code: 'KeyC', metaKey: true }), 'copy')).toBe(false);
	});
});

describe('KeyboardKeyInputService and NativeHotKeysService', () => {
	let press: ReturnType<typeof fakeWindow>['press'];
	let activeTab: string;
	let keys: KeyboardKeyInputService;
	let hotKeys: NativeHotKeysService;

	beforeEach(() => {
		const fake = fakeWindow();
		press = fake.press;
		vi.stubGlobal('window', fake.window);
		vi.stubGlobal('HTMLElement', FakeHTMLElement);
		activeTab = 'diagram';
		keys = new KeyboardKeyInputService();
		hotKeys = new NativeHotKeysService(keys);
		vi.spyOn(operatingSystemService, 'isMacOS').mockReturnValue(true);
		keys.initialize(() => activeTab);
		hotKeys.initialize();
	});

	afterEach(() => {
		keys.deactivate();
		hotKeys.deactivate();
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});

	it('calls only the latest handler of a plain key and prevents the default', () => {
		const first = vi.fn();
		const second = vi.fn();
		keys.on('J', first);
		keys.on('J', second);
		expect(press({}).defaultPrevented).toBe(true);
		expect(second).toHaveBeenCalledTimes(1);
		expect(first).not.toHaveBeenCalled();
	});

	it.each(MODIFIED)('a plain key does not answer to %o', (mod) => {
		const handler = vi.fn();
		keys.on('J', handler);
		press(mod);
		expect(handler).not.toHaveBeenCalled();
	});

	it('leaves the default when the handler returns false, and nothing happens after unsubscribe', () => {
		const handler = vi.fn(() => false);
		const off = keys.on('Delete', handler);
		expect(press({ key: 'Backspace', code: 'Backspace' }).defaultPrevented).toBe(false);
		off();
		press({ key: 'Backspace', code: 'Backspace' });
		expect(handler).toHaveBeenCalledTimes(1);
	});

	it('ignores keys typed into a text field', () => {
		const handler = vi.fn();
		keys.on('S', handler);
		press({ key: 's', code: 'KeyS', target: new FakeHTMLElement('INPUT') });
		expect(handler).not.toHaveBeenCalled();
	});

	it('calls only the handlers of the active tab, or the app ones', () => {
		const diagram = vi.fn();
		const section = vi.fn();
		const app = vi.fn();
		keys.on('Escape', app);
		keys.on('Escape', diagram, 'diagram');
		keys.on('Escape', section, 'cs-1');
		press({ key: 'Escape', code: 'Escape' });
		expect(diagram).toHaveBeenCalledTimes(1);
		activeTab = 'cs-2';
		press({ key: 'Escape', code: 'Escape' });
		expect(app).toHaveBeenCalledTimes(1);
		expect(section).not.toHaveBeenCalled();
	});

	it('does not run a plain key handler for a Cmd/Ctrl shortcut of the same key', () => {
		const plain = vi.fn();
		keys.on('D', plain);
		press({ key: 'd', code: 'KeyD', metaKey: true });
		expect(plain).not.toHaveBeenCalled();
	});

	it('calls the native shortcut of the active tab only', () => {
		const diagram = vi.fn();
		const section = vi.fn();
		hotKeys.on('duplicate', diagram, { tab: 'diagram' });
		hotKeys.on('duplicate', section, { tab: 'cs-1' });
		press({ key: 'd', code: 'KeyD', metaKey: true });
		expect(diagram).toHaveBeenCalledTimes(1);
		expect(section).not.toHaveBeenCalled();
		activeTab = 'cs-1';
		press({ key: 'd', code: 'KeyD', metaKey: true });
		expect(section).toHaveBeenCalledTimes(1);
	});

	it('runs a capture shortcut before the bubble ones and stops the key', () => {
		const bubble = vi.fn();
		const capture = vi.fn();
		hotKeys.on('undo', bubble);
		hotKeys.on('undo', capture, { capture: true });
		const event = press({ key: 'z', code: 'KeyZ', metaKey: true });
		expect(capture).toHaveBeenCalledTimes(1);
		expect(bubble).not.toHaveBeenCalled();
		expect(event.defaultPrevented).toBe(true);
	});

	it('builds the shortcut labels from the key labels', () => {
		expect(hotKeys.getLabel('undo')).toBe('⌘Z');
		expect(hotKeys.getLabel('redo')).toBe('⇧⌘Z');
		expect(keys.getLabel('Delete')).toBe('⌫');
		vi.mocked(operatingSystemService.isMacOS).mockReturnValue(false);
		expect(hotKeys.getLabel('redo')).toBe('Ctrl+Shift+Z');
		expect(hotKeys.getLabel('copy')).toBe('Ctrl+C');
		expect(keys.getLabel('Delete')).toBe('Del');
		expect(keys.getLabel('Escape')).toBe('Esc');
	});
});
