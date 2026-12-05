import { reactive } from 'vue';
import type { FbdStore, JointUID } from './fbdStore.types';
import type { EditorTool, ElementRef, SessionActions, SessionState, ViewSide } from './createSessionState.types';

/** A fresh session state: every calculator instance has its own */
export const createSessionState = () => reactive<SessionState>({
	view: { side: 'mixed', reversed: false },
	activeTool: null,
	supportType: 'pinned',
	selection: null,
	hover: null,
	pendingBarStart: null,
});

/** Two refs are the same when kind and id are equal (or both are null) */
export const isSameRef = (a: ElementRef | null, b: ElementRef | null): boolean => {
	return a === b || (a !== null && b !== null && a.kind === b.kind && a.id === b.id);
};

const isRefAlive = (ref: ElementRef | null, store: FbdStore): boolean => {
	if (!ref) return true;
	return ref.kind === 'joint' ? ref.id in store.joints : ref.id in store.bars;
};

/** The actions on `session` */
export const createSessionActions = (session: SessionState): SessionActions => {
	const setView = (side: ViewSide, reversed = false) => {
		session.view.side = side;
		session.view.reversed = side !== 'mixed' && reversed;
	};
	const setActiveTool = (tool: EditorTool | null) => {
		session.activeTool = tool;
		session.pendingBarStart = null;
	};
	const toggleTool = (tool: EditorTool) => {
		setActiveTool(session.activeTool === tool ? null : tool);
	};
	const setSupportType: SessionActions['setSupportType'] = (type) => {
		session.supportType = type;
	};
	const select = (ref: ElementRef | null) => {
		if (!isSameRef(session.selection, ref)) {
			session.selection = ref ? { kind: ref.kind, id: ref.id } : null;
		}
	};
	const setHover = (ref: ElementRef | null) => {
		if (!isSameRef(session.hover, ref)) {
			session.hover = ref ? { kind: ref.kind, id: ref.id } : null;
		}
	};
	const setPendingBarStart = (id: JointUID | null) => {
		session.pendingBarStart = id;
	};
	const pruneSessionRefs = (store: FbdStore) => {
		if (!isRefAlive(session.selection, store)) session.selection = null;
		if (!isRefAlive(session.hover, store)) session.hover = null;
		if (session.pendingBarStart !== null && !(session.pendingBarStart in store.joints)) session.pendingBarStart = null;
	};
	return { setView, setActiveTool, toggleTool, setSupportType, select, setHover, setPendingBarStart, pruneSessionRefs };
};
