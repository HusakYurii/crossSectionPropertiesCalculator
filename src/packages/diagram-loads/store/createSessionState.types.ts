import type { BarUID, FbdStore, JointUID, SupportType } from './fbdStore.types';

/** the side the 3D view looks at; 'mixed' is free orbit, looking from no particular side */
export type ViewSide = 'top' | 'front' | 'right' | 'mixed';
/** the sides a face of the view cube aligns the camera to */
export type AlignedViewSide = Exclude<ViewSide, 'mixed'>;
/** the side the view shows; reversed looks at it from the opposite face (Bottom, Back, Left), so the store still says top, front, right */
export type ViewState = { side: ViewSide; reversed: boolean };
/** the tool that decides what a click does */
export type EditorTool = 'joint' | 'bar' | 'support';
/** what can be hovered or selected; a support is never one on its own: it resolves to its joint */
export type ElementRef = { kind: 'joint'; id: JointUID } | { kind: 'bar'; id: BarUID };
export type SessionState = {
	/** never saved or put in the history */
	view: ViewState;
	/** null: no tool, only navigation (the default) */
	activeTool: EditorTool | null;
	/** the type the Support tool attaches */
	supportType: SupportType;
	selection: ElementRef | null;
	hover: ElementRef | null;
	/** the Bar tool's first clicked joint */
	pendingBarStart: JointUID | null;
};
/** declared by hand, not ReturnType<...>, so the colocation lint does not flag it */
export type SessionActions = {
	/** reversed is always stored false for 'mixed' */
	setView: (side: ViewSide, reversed?: boolean) => void;
	/** always clears the pending bar start */
	setActiveTool: (tool: EditorTool | null) => void;
	/** the same tool again turns it off, another tool switches to it */
	toggleTool: (tool: EditorTool) => void;
	setSupportType: (type: SupportType) => void;
	select: (ref: ElementRef | null) => void;
	/** does nothing when the value is equal, so the view does not re-render */
	setHover: (ref: ElementRef | null) => void;
	setPendingBarStart: (id: JointUID | null) => void;
	/** nulls selection, hover and pendingBarStart when they name an id that is no longer in the store */
	pruneSessionRefs: (store: FbdStore) => void;
};
