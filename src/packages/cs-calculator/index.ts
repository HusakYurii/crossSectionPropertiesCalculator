// public API of the cs-calculator package: the app imports the package only through this file
export { default as CSCalculatorWorkspace } from './CSCalculatorWorkspace.vue'
export { default as CsTopPanel } from './features/top-bar/TopPanel.vue';
export { default as CsHelpPages } from './features/help-docs/HelpPages.vue';
export { CS_INFO_TOPICS } from './store/ui/infoTopics';
export type { CsInfoTopic } from './store/ui/infoTopics';
export { bootReport } from './bootReport';
export { createCalculator as createCSCalculator } from './store/createCalculator';
export type { Calculator as CSCalculator } from './store/createCalculator.types';
export type { ProjectFile } from './store/persistence/projectFile';
// the app project file holds one project file per cross-section project
export { buildProjectFile as buildCsProjectFile } from './store/persistence/storeDataExporter';
export { parseProjectData as parseCsProjectData } from './store/persistence/storeDataImporter';
export { IMPORT_ERRORS as CS_IMPORT_ERRORS } from './features/top-bar/importMessages';
