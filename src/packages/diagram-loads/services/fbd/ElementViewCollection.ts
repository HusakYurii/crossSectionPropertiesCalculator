import type { Group } from 'three';
import type { UID } from '@packages-diagram-loads/store/fbdStore.types';
import type { ElementView } from '@packages-diagram-loads/features/free-body-diagram-viewer/components';
import type { ElementViewCollectionProps } from './ElementViewCollection.types';

/**
 * The views of one kind of element (joints, bars or supports), kept in step with the store: the 3D version of
 * DrawTargetsCollection + syncBeams. Existing views are never rebuilt, so their objects keep their identity.
 */
export class ElementViewCollection<V extends ElementView> {
	private _group: Group;
	private _getIds: () => UID[];
	private _create: (id: UID) => V;
	private _views = new Map<UID, V>();

	constructor(props: ElementViewCollectionProps<V>) {
		this._group = props.group;
		this._getIds = props.getIds;
		this._create = props.create;
	}

	/** structural sync: adds the views of new ids, drops (removes and disposes) the views whose element is gone */
	syncMembers(): { added: V[]; removed: number } {
		const ids = this._getIds();
		const wanted = new Set(ids);
		let removed = 0;
		for (const [id, view] of this._views) {
			if (!wanted.has(id) || !view.exists()) {
				this._remove(id, view);
				removed++;
			}
		}
		const added: V[] = [];
		for (const id of ids) {
			if (this._views.has(id)) {
				continue;
			}
			const view = this._create(id);
			view.updateFromStore();
			if (!view.exists()) {
				view.dispose();
				continue;
			}
			this._views.set(id, view);
			this._group.add(view.object);
			added.push(view);
		}
		return { added, removed };
	}

	/** data sync: updateFromStore on every view; returns the views that moved */
	syncData(): V[] {
		const moved: V[] = [];
		for (const view of this._views.values()) {
			if (view.updateFromStore()) {
				moved.push(view);
			}
		}
		return moved;
	}

	/** the view of an id, if any */
	get(id: UID): V | undefined {
		return this._views.get(id);
	}

	/** every view */
	values(): IterableIterator<V> {
		return this._views.values();
	}

	/** removes and disposes every view */
	clear(): void {
		for (const [id, view] of this._views) {
			this._remove(id, view);
		}
	}

	private _remove(id: UID, view: V): void {
		this._group.remove(view.object);
		view.dispose();
		this._views.delete(id);
	}
}
