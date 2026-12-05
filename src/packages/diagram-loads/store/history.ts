import { ref, toRaw } from 'vue';
import { copyPlainData, isSamePlainData } from '@/shared/utils/plainData';
import type { FbdStore } from './fbdStore.types';
import type { SessionState } from './createSessionState.types';

type Snapshot = FbdStore;

type Entry = { before: Snapshot; after: Snapshot };

const MAX_STEPS = 100;

/** What the history needs from its calculator */
type HistoryCalculator = {
	store: FbdStore;
	session: SessionState;
	actions: { pruneSessionRefs(store: FbdStore): void };
};

/**
 * Undo / redo for the diagram. The model is small, so a step keeps whole snapshots of the store (plain copies, never
 * proxies). commit() compares the store with the last saved snapshot (`_base`). It satisfies HistoryScope
 * (@/shared/types/historyScope).
 *
 * Snapshots are never edited after they are made, so a step's `after` is shared as the next step's `before`.
 */
export class History {
	private _calc: HistoryCalculator;

	constructor(calc: HistoryCalculator) {
		this._calc = calc;
		this._base = copyPlainData(toRaw(calc.store));
	}

	// plain arrays on purpose, so Vue does not wrap them. Only canUndo and canRedo are reactive
	private _undoStack: Entry[] = [];
	private _redoStack: Entry[] = [];
	private _base: Snapshot;
	private _blockers = new Set<() => boolean>();
	private _beforeCommit = new Set<() => void>();

	private _updateFlags() {
		this.canUndo.value = this._undoStack.length > 0;
		this.canRedo.value = this._redoStack.length > 0;
	}

	/** Writes the snapshot into the store in place: the objects that stay keep their identity */
	private _restore(snapshot: Snapshot) {
		const store = this._calc.store;
		for (const group of ['joints', 'bars', 'supports'] as const) {
			const target = store[group] as Record<string, unknown>;
			const source = snapshot[group] as Record<string, unknown>;
			for (const key of Object.keys(target)) {
				if (!(key in source)) {
					delete target[key];
				}
			}
			for (const key of Object.keys(source)) {
				if (isSamePlainData(target[key], source[key])) {
					continue;
				}
				const existing = target[key];
				const value = copyPlainData(source[key]);
				if (existing && typeof existing === 'object' && !Array.isArray(existing)) {
					Object.assign(existing, value);
				} else {
					target[key] = value;
				}
			}
		}
		// safe: snapshots are never mutated, and only copies are written into the store
		this._base = snapshot;
		this._calc.actions.pruneSessionRefs(store);
	}

	/** Edits that are still waiting get saved first, so they are part of what undo takes back */
	private _settlePendingEdits() {
		this._beforeCommit.forEach((callback) => callback());
		this.commit();
	}

	// public API ====================================

	readonly canUndo = ref(false);
	readonly canRedo = ref(false);

	/** True while any registered blocker says so (a drag is going on): undo and redo wait */
	isBlocked(): boolean {
		for (const probe of this._blockers) {
			if (probe()) {
				return true;
			}
		}
		return false;
	}

	/** Registers a probe; returns the function that removes it */
	addBlocker(probe: () => boolean): () => void {
		this._blockers.add(probe);
		return () => { this._blockers.delete(probe); };
	}

	/** Runs before undo / redo commit, so edits that are still waiting land first */
	onBeforeCommit(callback: () => void): () => void {
		this._beforeCommit.add(callback);
		return () => { this._beforeCommit.delete(callback); };
	}

	/** Takes the current store as the new starting point and forgets every step */
	reset(): void {
		this._base = copyPlainData(toRaw(this._calc.store));
		this._undoStack.length = 0;
		this._redoStack.length = 0;
		this._updateFlags();
	}

	/** Saves what changed since the last commit as one step. Does nothing when there is no difference */
	commit(): boolean {
		if (isSamePlainData(this._calc.store, this._base)) {
			return false;
		}
		const after = copyPlainData(toRaw(this._calc.store));
		this._undoStack.push({ before: this._base, after });
		this._base = after;
		this._redoStack.length = 0;
		while (this._undoStack.length > MAX_STEPS) {
			this._undoStack.shift();
		}
		this._updateFlags();
		return true;
	}

	/** Takes the last step back; false when blocked or there is none */
	undo(): boolean {
		if (this.isBlocked()) {
			return false;
		}
		this._settlePendingEdits();
		const entry = this._undoStack.pop();
		if (!entry) {
			this._updateFlags();
			return false;
		}
		this._restore(entry.before);
		this._redoStack.push(entry);
		this._updateFlags();
		return true;
	}

	/** Takes the last undone step back again; false when blocked or there is none */
	redo(): boolean {
		if (this.isBlocked()) {
			return false;
		}
		this._settlePendingEdits();
		const entry = this._redoStack.pop();
		if (!entry) {
			this._updateFlags();
			return false;
		}
		this._restore(entry.after);
		this._undoStack.push(entry);
		this._updateFlags();
		return true;
	}
}
