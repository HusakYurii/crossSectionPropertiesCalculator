import { onMounted, onUnmounted } from 'vue';
import { keyboardKeyInputService } from '@/shared/services/hotkeys/KeyboardKeyInputService';
import type { KeyboardKey, KeyboardKeyHandler } from '@/shared/services/hotkeys/KeyboardKeyInputService.types';
import { injectKeyboardTab } from './useKeyboardTab';

/** Subscribes to a plain keyboard key while the component is mounted, for the app tab it is in */
export const useKeyboardKeyInput = (key: KeyboardKey, handler: KeyboardKeyHandler) => {
	const tab = injectKeyboardTab();
	let unsubscribe: (() => void) | null = null;
	onMounted(() => {
		unsubscribe = keyboardKeyInputService.on(key, handler, tab);
	});
	onUnmounted(() => {
		unsubscribe && unsubscribe();
		unsubscribe = null;
	});
}
