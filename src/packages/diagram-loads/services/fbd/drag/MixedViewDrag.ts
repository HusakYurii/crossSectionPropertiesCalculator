import { Vector3 } from 'three';
import { intersectViewPlane } from '@packages-diagram-loads/canvas/viewportMath';
import type { GridAxis } from '@packages-diagram-loads/canvas/primitives/Grid3D.types';
import { AbstractDragStrategy } from './AbstractDragStrategy';
import type { DragTarget } from './AbstractDragStrategy.types';

const ALL_AXES: readonly GridAxis[] = ['x', 'y', 'z'];

/**
 * The drag of the free view: the grabbed point moves on the view plane through it (the plane facing the camera), so x,
 * y and z all follow the pointer as much as the camera faces them. Seen from above it moves about in X and Z, seen level
 * mostly in Y. The camera cannot turn during an element press, so the plane stays put. All three coordinates snap.
 */
export class MixedViewDrag extends AbstractDragStrategy {
	private _anchor = new Vector3();
	private _pressHit = new Vector3();
	private _hit = new Vector3();
	private _hasPress = false;

	protected _onBegin(target: DragTarget, pressX: number, pressY: number): void {
		this._anchor.copy(target.anchor);
		this._hasPress = this._hitAt(pressX, pressY, this._pressHit);
	}

	protected _computeDelta(clientX: number, clientY: number, out: Vector3): boolean {
		if (!this._hasPress || !this._hitAt(clientX, clientY, this._hit)) {
			return false;
		}
		out.subVectors(this._hit, this._pressHit);
		return true;
	}

	protected _movingAxes(): readonly GridAxis[] {
		return ALL_AXES;
	}

	private _hitAt(clientX: number, clientY: number, out: Vector3): boolean {
		const ray = this._rayAt(clientX, clientY);
		return ray !== null && intersectViewPlane(ray, this._props.getCamera(), this._anchor, out) !== null;
	}
}
