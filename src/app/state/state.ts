import { createCSCalculator } from '@packages-cs-calculator/index';
import { diagramHistory } from '@packages-diagram-loads/index';
import { appHistory } from '@/app/history/AppHistory';
import { createAppState, DIAGRAM_TAB } from './appState';

/** the one app state of the running app */
export const state = createAppState({ createCalculator: createCSCalculator, history: appHistory });

// never unregistered: the diagram calculator lives as long as the app
// TODO: when diagram loading arrives, replaceProject must call diagramCalculator.actions.clearAll() and history.reset()
appHistory.register(DIAGRAM_TAB, diagramHistory);
