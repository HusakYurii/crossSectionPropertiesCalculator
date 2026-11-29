import type { ProjectFile } from './projectFile';

export type ImportResult = 'ok' | 'invalid' | 'no-file' | 'parse-error' | 'load-failed';

/** a project file read from a picked file, not yet loaded into any instance */
export type ReadProjectResult = { ok: true; project: ProjectFile } | { ok: false; error: Exclude<ImportResult, 'ok' | 'load-failed'> };
