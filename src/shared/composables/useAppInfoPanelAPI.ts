import { inject } from 'vue';
import { APP_INFO_PANEL_API_KEY } from '@/shared/types/appInfoPanelAPI';
import type { AppInfoPanelAPI } from '@/shared/types/appInfoPanelAPI';

/** The info panel API provided by the app above; call it in setup */
export function useAppInfoPanelAPI<T extends string = string>(): AppInfoPanelAPI<T> {
	const appInfoPanelAPI = inject(APP_INFO_PANEL_API_KEY, null);
	if (!appInfoPanelAPI) {
		throw new Error('useAppInfoPanelAPI() was called without the app info panel API: the app must provide APP_INFO_PANEL_API_KEY above this component');
	}
	return appInfoPanelAPI as AppInfoPanelAPI<string> as AppInfoPanelAPI<T>;
}
