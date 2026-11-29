import { computed, ref, shallowReactive } from 'vue';
import type { HistoryScope } from '@/shared/types/historyScope';

/**
 * The global undo/redo: a router to the history of the active tab. It knows no package, scopes are registered
 * by tab id. Switching tabs is not a step; a tab without a scope has nothing to undo.
 */
export class AppHistory {
	private _activeTab = ref<string | null>(null);
	// shallow: the scopes are histories with refs, Vue must not wrap and unwrap them
	private _scopes = shallowReactive(new Map<string, HistoryScope>());

	private _active = computed(() => (this._activeTab.value === null ? undefined : this._scopes.get(this._activeTab.value)));

	readonly canUndo = computed(() => this._active.value?.canUndo.value ?? false);
	readonly canRedo = computed(() => this._active.value?.canRedo.value ?? false);

	setActiveTab(tabId: string | null) {
		this._activeTab.value = tabId;
	}

	/** returns the function that removes the scope again */
	register(tabId: string, scope: HistoryScope): () => void {
		this._scopes.set(tabId, scope);
		return () => {
			if (this._scopes.get(tabId) === scope) this._scopes.delete(tabId);
		};
	}

	undo(): boolean {
		const scope = this._active.value;
		return !!scope && !scope.isBlocked() && scope.undo();
	}

	redo(): boolean {
		const scope = this._active.value;
		return !!scope && !scope.isBlocked() && scope.redo();
	}
}

export const appHistory = new AppHistory();
