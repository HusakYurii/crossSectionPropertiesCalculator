import { reactive } from 'vue';
import type { SessionActions, SessionState, ViewSide } from './createSessionState.types';

/** A fresh session state: every calculator instance has its own */
export const createSessionState = () => reactive<SessionState>({ view: { side: 'mixed', reversed: false } });

export const createSessionActions = (session: SessionState): SessionActions => {
	const setView = (side: ViewSide, reversed = false) => {
		session.view.side = side;
		session.view.reversed = side !== 'mixed' && reversed;
	};
	return { setView };
};
