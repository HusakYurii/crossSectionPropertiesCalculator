import type { Ref } from 'vue';

/** One undo/redo stack the app history can route to; a package's own history satisfies it structurally */
export type HistoryScope = {
	canUndo: Readonly<Ref<boolean>>;
	canRedo: Readonly<Ref<boolean>>;
	/** true when a step was undone */
	undo(): boolean;
	redo(): boolean;
	/** true while an interaction (a drag, an open dialog) must not be interrupted by an undo/redo */
	isBlocked(): boolean;
};
