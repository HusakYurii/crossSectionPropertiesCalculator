// public API of the diagram-loads package: the app imports the package only through this file
import { diagramCalculator } from './store/state';

export { default as DiagramAndLoadsWorkspace } from './DiagramAndLoadsWorkspace.vue';

/** the undo/redo of the diagram (the root calculator's history), registered with the app history by the app */
export const diagramHistory = diagramCalculator.history;
