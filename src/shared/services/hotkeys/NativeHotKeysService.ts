import type { Service } from '@/shared/types/service';
import type { KeyboardKey } from './KeyboardKeyInputService.types';
import type { HotKeyHandler, HotKeyId, HotKeyOptions } from './NativeHotKeysService.types';
import type { KeyboardKeyInputService } from './KeyboardKeyInputService';
import { KEYBOARD_KEYS, KeyHandlers, hasModKey, isEditingNativeInputsNow, keyboardKeyInputService } from './KeyboardKeyInputService';
import { operatingSystemService } from './OperatingSystemService';

type HotKeyDefinition = {
	key: KeyboardKey;
	shift?: boolean;
	/** an auto-repeated press counts too */
	repeat?: boolean;
	/** an extra condition, checked last */
	when?: () => boolean;
};

/** Cmd/Ctrl (+ Shift) + a key of KeyboardKeyInputService, never with Alt */
export const HOT_KEYS: Record<HotKeyId, HotKeyDefinition> = {
	undo: { key: 'Z', repeat: true },
	redo: { key: 'Z', shift: true, repeat: true },
	// selected text on the page is copied the usual way
	copy: { key: 'C', when: () => !window.getSelection()?.toString() },
	paste: { key: 'V' },
	duplicate: { key: 'D' },
};

const HOT_KEY_IDS = Object.keys(HOT_KEYS) as HotKeyId[];

export const isHotKeyPressed = (event: KeyboardEvent, id: HotKeyId): boolean => {
	const { key, shift = false, repeat = false, when } = HOT_KEYS[id];
	return hasModKey(event) && !event.altKey && event.shiftKey === shift && (repeat || !event.repeat)
		&& KEYBOARD_KEYS[key].isPressed(event) && (when?.() ?? true);
}

/**
 * The Cmd/Ctrl shortcuts of the app, built on the keys of KeyboardKeyInputService.
 * Like there, only the handlers of the active app tab (and the app's own) are called, and the newest one wins.
 *
 * Bubble subscribers (the app history, the shape clipboard): a modal that stops keydown from bubbling silences them.
 *
 * Capture subscribers (the history of the shape dialog): the modal's stop would hide the key from them too,
 * so they listen in the capture phase. They always preventDefault and stop the event, so the key never reaches
 * the bubble subscribers, even when the handler is blocked and does nothing. Do not unify the two.
 */
export class NativeHotKeysService implements Service {
	private _bubbleHandlers = new KeyHandlers<HotKeyId, HotKeyHandler>();
	private _captureHandlers = new KeyHandlers<HotKeyId, HotKeyHandler>();
	/** the key labels and the active app tab */
	private _keys: KeyboardKeyInputService;

	constructor(keys: KeyboardKeyInputService = keyboardKeyInputService) {
		this._keys = keys;
	}

	initialize(): void {
		window.addEventListener('keydown', this._onCaptureKeyDown, true);
		window.addEventListener('keydown', this._onBubbleKeyDown, false);
	}

	deactivate(): void {
		window.removeEventListener('keydown', this._onCaptureKeyDown, true);
		window.removeEventListener('keydown', this._onBubbleKeyDown, false);
	}

	on(id: HotKeyId, handler: HotKeyHandler, { capture = false, tab = null }: HotKeyOptions = {}): () => void {
		return (capture ? this._captureHandlers : this._bubbleHandlers).add(id, handler, tab);
	}

	/** the shortcut text for menu hints, in the layout of the current OS */
	getLabel(id: HotKeyId): string {
		const { key, shift } = HOT_KEYS[id];
		const label = this._keys.getLabel(key);
		return operatingSystemService.isMacOS() ? `${shift ? '⇧' : ''}⌘${label}` : `Ctrl+${shift ? 'Shift+' : ''}${label}`;
	}

	private _match(event: KeyboardEvent, handlers: KeyHandlers<HotKeyId, HotKeyHandler>): HotKeyHandler | undefined {
		// the native undo, copy and paste of a text field keep working
		if (isEditingNativeInputsNow(event.target)) {
			return undefined;
		}
		const id = HOT_KEY_IDS.find((hotKey) => isHotKeyPressed(event, hotKey));
		return id && handlers.latest(id, this._keys.isActiveTab);
	}

	private _onCaptureKeyDown = (event: KeyboardEvent): void => {
		const handler = this._match(event, this._captureHandlers);
		if (!handler) {
			return;
		}
		event.preventDefault();
		event.stopPropagation();
		handler();
	};

	private _onBubbleKeyDown = (event: KeyboardEvent): void => {
		const handler = this._match(event, this._bubbleHandlers);
		if (handler && handler() !== false) {
			event.preventDefault();
		}
	};
}

export const nativeHotKeysService = new NativeHotKeysService();
