import { Vector3 } from 'three';
import { intersectAxisPlane } from '@packages-diagram-loads/canvas/viewportMath';
import type { GridAxis } from '@packages-diagram-loads/canvas/primitives/Grid3D.types';
import { AbstractDragStrategy } from './AbstractDragStrategy';
import type { DragTarget } from './AbstractDragStrategy.types';

const IN_PLANE: Record<GridAxis, readonly GridAxis[]> = { x: ['y', 'z'], y: ['x', 'z'], z: ['x', 'y'] };

/**
 * The drag of a side view: the grabbed point moves in the plane looked at, through the grabbed point itself, so the
 * depth is kept. Both in-plane coordinates snap.
 */
export class PlaneViewDrag extends AbstractDragStrategy {
	private _axis: GridAxis = 'y';
	private _offset = 0;
	private _pressHit = new Vector3();
	private _hit = new Vector3();
	private _hasPress = false;

	protected _onBegin(target: DragTarget, pressX: number, pressY: number): void {
		this._axis = this._props.getPlaneAxis();
		this._offset = target.anchor[this._axis];
		this._hasPress = this._hitAt(pressX, pressY, this._pressHit);
	}

	protected _computeDelta(clientX: number, clientY: number, out: Vector3): boolean {
		if (!this._hasPress || !this._hitAt(clientX, clientY, this._hit)) {
			return false;
		}
		out.subVectors(this._hit, this._pressHit);
		out[this._axis] = 0;
		return true;
	}

	protected _movingAxes(): readonly GridAxis[] {
		return IN_PLANE[this._axis];
	}

	private _hitAt(clientX: number, clientY: number, out: Vector3): boolean {
		const ray = this._rayAt(clientX, clientY);
		return ray !== null && intersectAxisPlane(ray, this._axis, this._offset, out) !== null;
	}
}
