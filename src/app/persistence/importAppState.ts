import { parseCsProjectData } from '@packages-cs-calculator/index';
import type { ProjectFile } from '@packages-cs-calculator/index';
import { createUid } from '@/shared/utils/createUid';
import type { AppStateData } from '@/app/state/appState.types';
import type { ImportAppStateResult } from './importAppState.types';

type CsProjects = AppStateData['csCalculatorProjects'];
type CsEntry = CsProjects[string];

const isRecord = (value: unknown): value is Record<string, any> => {
	return value !== null && typeof value === 'object';
};

/** undefined when the text is not JSON: JSON.parse never returns undefined */
const parseJson = (text: string): unknown => {
	try {
		return JSON.parse(text);
	} catch {
		return undefined;
	}
};

const isAppStateFile = (data: unknown): data is Record<string, any> => {
	if (!isRecord(data)) {
		return false;
	}
	return isRecord(data.csCalculatorProjects);
};

const hasValidGeometry = (project: ProjectFile): boolean => {
	const state: unknown = project.state;
	if (!isRecord(state)) {
		return false;
	}
	if (!isRecord(state.geometry)) {
		return false;
	}
	return Object.values(state.geometry).every(isRecord);
};

/** the name falls back to the id the project had in the file */
const parseCsEntry = (id: string, entry: unknown): CsEntry | null => {
	if (!isRecord(entry)) {
		return null;
	}
	const project = parseCsProjectData(entry.project);
	if (!project) {
		return null;
	}
	if (!hasValidGeometry(project)) {
		return null;
	}
	const hasName = typeof entry.name === 'string' && entry.name !== '';
	return { name: hasName ? entry.name : id, project };
};

/** Reads and validates a picked app state file without loading it anywhere */
export async function importAppState(file: File | undefined): Promise<ImportAppStateResult> {
	if (!file) {
		return { ok: false, error: 'no-file' };
	}
	const data = parseJson(await file.text());
	if (data === undefined) {
		return { ok: false, error: 'parse-error' };
	}
	if (!isAppStateFile(data)) {
		return { ok: false, error: 'invalid' };
	}
	const csCalculatorProjects: CsProjects = {};
	for (const [id, entry] of Object.entries<unknown>(data.csCalculatorProjects)) {
		const csEntry = parseCsEntry(id, entry);
		if (!csEntry) {
			return { ok: false, error: 'invalid' };
		}
		// fresh keys: the ids in the file are never trusted as record keys
		csCalculatorProjects[createUid()] = csEntry;
	}
	return { ok: true, data: { diagramAndLoadsProject: {}, csCalculatorProjects } };
}
