import type { ProjectFile } from '@packages-cs-calculator/store/persistence/projectFile';

export type ReportSnapshot = {
	createdAt: string; // ISO
	project: ProjectFile;
};
