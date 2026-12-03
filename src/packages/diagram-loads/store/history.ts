import { ref } from 'vue';

/**
 * A placeholder until the diagram has editable data: it has the shape of HistoryScope (@/shared/types/historyScope) and
 * records nothing. It is not registered with the app history yet.
 */
export class History {
	readonly canUndo = ref(false);
	readonly canRedo = ref(false);

	undo(): boolean {
		return false;
	}

	redo(): boolean {
		return false;
	}

	isBlocked(): boolean {
		return false;
	}

	reset(): void {}

	commit(): boolean {
		return false;
	}
}
