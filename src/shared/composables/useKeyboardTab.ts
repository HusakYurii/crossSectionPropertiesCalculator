import { inject, provide } from 'vue';
import type { InjectionKey } from 'vue';

const KEYBOARD_TAB_KEY: InjectionKey<string> = Symbol('keyboardTab');

/** keys and shortcuts subscribed below this component answer only while this app tab is active */
export const provideKeyboardTab = (tabId: string) => provide(KEYBOARD_TAB_KEY, tabId);

/** the app tab of the calling component; null outside any tab (the app itself) */
export const injectKeyboardTab = (): string | null => inject(KEYBOARD_TAB_KEY, null);
