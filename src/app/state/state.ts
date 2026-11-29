import { createCSCalculator } from '@packages-cs-calculator/index';
import { appHistory } from '@/app/history/AppHistory';
import { createAppState } from './appState';

/** the one app state of the running app */
export const state = createAppState({ createCalculator: createCSCalculator, history: appHistory });
