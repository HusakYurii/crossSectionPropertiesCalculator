import { markRaw } from 'vue';
import type { ProjectFile } from './persistence/projectFile';
import { loadProjectData } from './persistence/storeDataImporter';
import { createEventBus } from '../services/EventBus';
import { History } from './history';
import { createSessionActions, createSessionState } from './csCalculatorSessionState';
import { createStore, createStoreActions } from './store';
import { createSectionModalActions, createSectionModalState } from './ui/sectionModal';
import type { CSCalculator } from './createCSCalculator.types';

type CreateCSCalculatorOptions = {
	id: string;
	name: string;
	/** loaded right away; the history starts from it */
	project?: ProjectFile;
};

/**
 * Makes one cross-section calculator. Its store, session state, dialog state, history, events and hatch counter
 * are its own, so any number of them can live side by side.
 */
export function createCSCalculator(options: CreateCSCalculatorOptions): CSCalculator {
	const store = createStore();
	const session = createSessionState();
	const sectionModal = createSectionModalState();

	const sessionActions = createSessionActions(session);
	const actions = {
		...createStoreActions(store, sessionActions.markStateDirty),
		...sessionActions,
		...createSectionModalActions(sectionModal, session),
	};

	// History and the event bus are classes with refs and callbacks: they must never be wrapped by Vue's reactive()
	const history = markRaw(new History({ store, session, actions }));
	const calc: CSCalculator = {
		id: options.id,
		name: options.name,
		store,
		session,
		ui: { sectionModal },
		history,
		events: markRaw(createEventBus()),
		actions,
	};

	// an empty calculator starts from an empty snapshot
	history.reset();
	if (options.project) {
		// a copy: the store mutates what it loads, and the caller's object (e.g. an example JSON module) may be cached
		// loadProjectData resets the history to the loaded project
		loadProjectData(calc, structuredClone(options.project));
	}
	return calc;
}
