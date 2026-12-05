import { onMounted, onUnmounted } from 'vue';
import { nativeHotKeysService } from '@/shared/services/hotkeys/NativeHotKeysService';
import type { HotKeyHandler, HotKeyId, HotKeyOptions } from '@/shared/services/hotkeys/NativeHotKeysService.types';
import { injectKeyboardTab } from './useKeyboardTab';

/** Subscribes to an app shortcut while the component is mounted, for the app tab it is in */
export const useHotKey = (id: HotKeyId, handler: HotKeyHandler, options: Omit<HotKeyOptions, 'tab'> = {}) => {
	const tab = injectKeyboardTab();
	let unsubscribe: (() => void) | null = null;
	onMounted(() => {
		unsubscribe = nativeHotKeysService.on(id, handler, { ...options, tab });
	});
	onUnmounted(() => {
		unsubscribe && unsubscribe();
		unsubscribe = null;
	});
}
