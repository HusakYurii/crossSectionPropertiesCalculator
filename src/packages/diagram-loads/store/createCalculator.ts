import { markRaw } from 'vue';
import { History } from './history';
import { createSessionActions, createSessionState } from './createSessionState';
import type { DiagramCalculator } from './createCalculator.types';

type CreateCalculatorOptions = {
	id: string;
};

/** Makes one diagram calculator. Its session state and history are its own, so any number of them can live side by side. */
export function createCalculator(options: CreateCalculatorOptions): DiagramCalculator {
	const session = createSessionState();
	const actions = createSessionActions(session);
	// the history is a class with refs: it must never be wrapped by Vue's reactive()
	const history = markRaw(new History());
	return { id: options.id, session, history, actions };
}
