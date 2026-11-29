import type { InjectionKey } from 'vue';

/** The app-owned help (info) panel, offered to every package; packages get it with useAppInfoPanelAPI() and never import the app */
export type AppInfoPanelAPI<T extends string = string> = {
	/** which help page is open, null when none; packages block hotkeys and local history while it is not null */
	infoPanelState: Readonly<{ topic: T | null }>;
	openInfoPanel: (topic: T) => void;
	closeInfoPanel: () => void;
};

export const APP_INFO_PANEL_API_KEY: InjectionKey<AppInfoPanelAPI> = Symbol('AppInfoPanelAPI');
