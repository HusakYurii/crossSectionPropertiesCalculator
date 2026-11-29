import { buildCsProjectFile } from '@packages-cs-calculator/index';
import { filesDownloader } from '@/shared/io/FilesDownloader';
import { MIME_JSON } from '@/shared/io/mimeTypes';
import { normalizeFileName } from '@/shared/io/fileNameUtils';
import type { AppStateData, AppState } from '@/app/state/appState.types';
import type { AppStateFile } from './exportAppState.types';

export const DEFAULT_APP_STATE_FILE_NAME = 'project';

/** the saved part of the app state: no session, no open tabs, no active tab */
export function exportAppState(state: Pick<AppState, 'csCalculatorProjects'>, fileName = DEFAULT_APP_STATE_FILE_NAME) {
	const csCalculatorProjects: AppStateData['csCalculatorProjects'] = {};
	for (const [id, calc] of Object.entries(state.csCalculatorProjects)) {
		csCalculatorProjects[id] = { name: calc.name, project: buildCsProjectFile(calc) };
	}
	const file: AppStateFile = {
		meta: { version: 1 },
		diagramAndLoadsProject: {},
		csCalculatorProjects,
	};
	filesDownloader.downloadText(normalizeFileName(fileName, 'json', DEFAULT_APP_STATE_FILE_NAME), JSON.stringify(file, null, 2), MIME_JSON);
}
