// public API of the cs-calculator package: the app imports the package only through this file
export { default as CsWorkspace } from './CsWorkspace.vue';
export { useCsSectionMenu } from './features/cs-menus/useCsSectionMenu';
export { default as CsSectionDialogs } from './features/cs-menus/CsSectionDialogs.vue';
export { default as CsShapesMenu } from './features/cs-menus/CsShapesMenu.vue';
export { default as CsHelpPages } from './features/help-docs/HelpPages.vue';
export { CS_INFO_TOPICS } from './store/ui/infoTopics';
export type { CsInfoTopic } from './store/ui/infoTopics';
export { bootReport } from './bootReport';
export { createCSCalculator } from './store/createCSCalculator';
export type { CSCalculator } from './store/createCSCalculator.types';
export type { ProjectFile } from './store/persistence/projectFile';
export { copySelectedShape, duplicateSelectedShape, hasClipboard, pasteShape } from './store/shapeClipboard';
// the app project file holds one project file per cross-section project
export { buildProjectFile as buildCsProjectFile } from './store/persistence/storeDataExporter';
export { parseProjectData as parseCsProjectData } from './store/persistence/storeDataImporter';
export { IMPORT_ERRORS as CS_IMPORT_ERRORS } from './features/cs-menus/importMessages';
