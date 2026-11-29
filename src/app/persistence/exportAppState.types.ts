import type { AppStateData } from '@/app/state/appState.types';

export type AppStateFile = AppStateData & {
	meta: { version: number };
};
