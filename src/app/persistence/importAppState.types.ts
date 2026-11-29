import type { AppStateData } from '@/app/state/appState.types';

export type ImportAppStateResult =
	| { ok: true; data: AppStateData }
	| { ok: false; error: 'no-file' | 'parse-error' | 'invalid' };
