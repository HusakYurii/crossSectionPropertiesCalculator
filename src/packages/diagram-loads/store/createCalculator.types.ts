import type { History } from './history';
import type { SessionActions, SessionState } from './createSessionState.types';

/** every action of one diagram calculator instance, bound to its session state */
export type DiagramCalculatorActions = SessionActions;

/** One diagram calculator: the session state and the history are its own, nothing is shared with other instances */
export type DiagramCalculator = {
	readonly id: string;
	/** the view side and other state that is never saved */
	readonly session: SessionState;
	readonly history: History;
	readonly actions: DiagramCalculatorActions;
};
