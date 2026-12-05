import type { Service } from '@/shared/types/service';
import type { KeyboardKey, KeyboardKeyHandler } from './KeyboardKeyInputService.types';
import { operatingSystemService } from './OperatingSystemService';

// SELECT is not here: it has no native undo, and focus stays on it after a change, so Cmd+Z must still reach the history
const inputTags = new Set(['INPUT', 'TEXTAREA']);
export const isEditingNativeInputsNow = (target: EventTarget | null) => {
	return target instanceof HTMLElement
		&& (target.isContentEditable || inputTags.has(target.tagName));
}

/*
	On a non-Latin layout `key` is a localized character, so the physical key decides;
	Latin layouts (Dvorak) go by key
*/
export const isLetterPressed = (event: KeyboardEvent, letter: string, code: string) => {
	const key = event.key.toLowerCase();
	return key === letter || (event.code === code && !/^[a-z]$/.test(key));
}

/** a key that belongs to an input method (IME) composition is not a command */
export const isImeComposing = (event: KeyboardEvent) => event.isComposing || event.keyCode === 229;

/** Cmd on Mac, Ctrl elsewhere */
export const hasModKey = (event: { ctrlKey: boolean; metaKey: boolean }) => event.ctrlKey || event.metaKey;

/** no Cmd/Ctrl, no Alt, no Shift, no auto-repeat, no IME composition */
const isPlainPress = (e: KeyboardEvent) => !hasModKey(e) && !e.altKey && !e.shiftKey && !e.repeat && !isImeComposing(e);

type KeyboardKeyDefinition = {
	/** the key itself, whatever modifiers are held */
	isPressed: (event: KeyboardEvent) => boolean;
	label: string;
	macLabel?: string;
};

const letter = (upper: string): KeyboardKeyDefinition => ({
	isPressed: (e) => isLetterPressed(e, upper.toLowerCase(), `Key${upper}`),
	label: upper,
});

export const KEYBOARD_KEYS: Record<KeyboardKey, KeyboardKeyDefinition> = {
	Escape: { isPressed: (e) => e.key === 'Escape', label: 'Esc' },
	Delete: { isPressed: (e) => e.key === 'Delete' || e.key === 'Backspace', label: 'Del', macLabel: '⌫' },
	B: letter('B'),
	C: letter('C'),
	D: letter('D'),
	J: letter('J'),
	S: letter('S'),
	V: letter('V'),
	Z: letter('Z'),
};

const KEYBOARD_KEY_NAMES = Object.keys(KEYBOARD_KEYS) as KeyboardKey[];

/** the key of the event, whatever modifiers are held, or null for a key not in KEYBOARD_KEYS */
export const getPressedKey = (event: KeyboardEvent): KeyboardKey | null =>
	KEYBOARD_KEY_NAMES.find((name) => KEYBOARD_KEYS[name].isPressed(event)) ?? null;

type Subscription<H> = { handler: H; tab: string | null };

/** The handlers of each key or shortcut, newest last. A handler with no tab belongs to the app and is always active */
export class KeyHandlers<Id, H> {
	private _map = new Map<Id, Subscription<H>[]>();

	add(id: Id, handler: H, tab: string | null): () => void {
		const subscription = { handler, tab };
		const list = this._map.get(id) ?? [];
		list.push(subscription);
		this._map.set(id, list);
		return () => {
			const index = list.indexOf(subscription);
			if (index !== -1) {
				list.splice(index, 1);
			}
		};
	}

	/** the newest handler whose tab is active (a dialog opened later wins) */
	latest(id: Id, isActiveTab: (tab: string | null) => boolean): H | undefined {
		const list = this._map.get(id) ?? [];
		for (let i = list.length - 1; i >= 0; i--) {
			if (isActiveTab(list[i].tab)) {
				return list[i].handler;
			}
		}
		return undefined;
	}
}

/**
 * Plain key presses (Escape, Delete, single letters). Subscribers name the key; the action is theirs.
 * NativeHotKeysService builds the Cmd/Ctrl shortcuts on the same keys.
 *
 * Only the handlers of the active app tab (and the app's own, with no tab) are called, so a tab never acts behind another.
 * Bubble phase only: a modal that stops keydown from bubbling silences these keys.
 * Keys typed into a text field are left to the field.
 */
export class KeyboardKeyInputService implements Service {
	private _handlers = new KeyHandlers<KeyboardKey, KeyboardKeyHandler>();
	private _getActiveTab: () => string | null = () => null;

	/** getActiveTab: the app tab whose handlers may answer */
	initialize(getActiveTab: () => string | null = () => null): void {
		this._getActiveTab = getActiveTab;
		window.addEventListener('keydown', this._onKeyDown, false);
	}

	deactivate(): void {
		window.removeEventListener('keydown', this._onKeyDown, false);
	}

	isActiveTab = (tab: string | null): boolean => tab === null || tab === this._getActiveTab();

	/** tab: the app tab the handler belongs to; null for the app itself */
	on(key: KeyboardKey, handler: KeyboardKeyHandler, tab: string | null = null): () => void {
		return this._handlers.add(key, handler, tab);
	}

	/** the key text for hints, in the layout of the current OS */
	getLabel(key: KeyboardKey): string {
		const { label, macLabel } = KEYBOARD_KEYS[key];
		return (operatingSystemService.isMacOS() && macLabel) || label;
	}

	private _onKeyDown = (event: KeyboardEvent): void => {
		if (isEditingNativeInputsNow(event.target) || !isPlainPress(event)) {
			return;
		}
		const key = getPressedKey(event);
		const handler = key && this._handlers.latest(key, this.isActiveTab);
		if (handler && handler() !== false) {
			event.preventDefault();
		}
	};
}

export const keyboardKeyInputService = new KeyboardKeyInputService();
