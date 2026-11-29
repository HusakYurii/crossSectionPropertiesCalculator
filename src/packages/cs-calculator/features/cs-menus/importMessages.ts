import type { ImportResult } from '@packages-cs-calculator/store/persistence/storeDataImporter.types';

/** the toast text of every way an import can fail */
export const IMPORT_ERRORS: Record<Exclude<ImportResult, 'ok'>, string> = {
	invalid: 'The JSON data is not valid. Probably wrong file',
	'no-file': "File wasn't picked up. Upload valid JSON file",
	'parse-error': 'Failed to parse the file, make sure it is the right one',
	'load-failed': 'Failed to load the example project',
};
