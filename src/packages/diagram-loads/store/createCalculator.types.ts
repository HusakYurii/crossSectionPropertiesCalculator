import type { History } from './history';
import type { FbdStore, FbdStoreActions } from './fbdStore.types';
import type { SessionActions, SessionState } from './createSessionState.types';

/** every action of one diagram calculator instance, bound to its store and session state */
export type DiagramCalculatorActions = FbdStoreActions & SessionActions;

/** One diagram calculator: the store, the session state and the history are its own, nothing is shared with other instances */
export type DiagramCalculator = {
	readonly id: string;
	/** the joints, bars and supports: saved later, recorded by the history */
	readonly store: FbdStore;
	/** the view side and other state that is never saved */
	readonly session: SessionState;
	readonly history: History;
	readonly actions: DiagramCalculatorActions;
};
