import { markRaw } from 'vue';
import { History } from './history';
import { createFbdStore, createFbdStoreActions } from './fbdStore';
import { createSessionActions, createSessionState } from './createSessionState';
import type { DiagramCalculator } from './createCalculator.types';

type CreateCalculatorOptions = {
	id: string;
};

/** Makes one diagram calculator. Its store, session state and history are its own, so any number of them can live side by side. */
export function createCalculator(options: CreateCalculatorOptions): DiagramCalculator {
	const store = createFbdStore();
	const session = createSessionState();
	const actions = { ...createFbdStoreActions(store), ...createSessionActions(session) };
	// the history is a class with refs: it must never be wrapped by Vue's reactive()
	const history = markRaw(new History({ store, session, actions }));
	history.reset();
	return { id: options.id, store, session, history, actions };
}
