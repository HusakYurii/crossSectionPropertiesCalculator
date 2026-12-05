import { toRaw } from 'vue';
import type { Object3D, Vector3 } from 'three';
import type { FbdStore, UID } from '@packages-diagram-loads/store/fbdStore.types';
import type { ElementViewProps, VisualState } from './ElementView.types';
import type { StructureResources } from './StructureResources';

/**
 * What every drawn element of the diagram can do. The collection and the renderer depend only on this, never on a
 * concrete view. A view draws one element, reads its own record from the store on every update, and keeps only the
 * values it last applied, to tell whether anything changed: the store is the one source of truth.
 */
export abstract class ElementView {
	/** the id of the element in the store */
	readonly id: UID;
	/** added to and removed from the renderer's group; never shared between views */
	abstract readonly object: Object3D;
	protected readonly _store: FbdStore;
	protected readonly _resources: StructureResources;
	private _state: VisualState = 'normal';

	constructor(props: ElementViewProps) {
		this.id = props.id;
		this._store = props.store;
		this._resources = props.resources;
	}

	/** how the view looks now */
	get state(): VisualState {
		return this._state;
	}

	/** true when the element still exists in the store (the collection drops the view otherwise) */
	abstract exists(): boolean;

	/** re-reads the store and touches the object only when a value differs from the cached one; true when it moved or changed */
	abstract updateFromStore(): boolean;

	/** keeps the size on screen: getPxPerUnitAt gives the CSS px per world unit at a point */
	abstract updateScreenSize(getPxPerUnitAt: (point: Vector3) => number): void;

	/** swaps to the shared material of that state; does nothing when it is the state already */
	setState(state: VisualState): void {
		if (state === this._state) {
			return;
		}
		this._state = state;
		this._applyState(state);
	}

	/** frees what the view owns: never a shared geometry or material; nothing by default */
	dispose(): void {}

	/** the store without the reactive proxy, so reading it never tracks anything */
	protected get _raw(): FbdStore {
		return toRaw(this._store);
	}

	/** puts the shared material of the state on the object */
	protected abstract _applyState(state: VisualState): void;
}
