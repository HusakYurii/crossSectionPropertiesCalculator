import { Ray, Vector2, Vector3 } from 'three';
import { snapValue } from '@packages-diagram-loads/canvas/gridSnap';
import { clientToNdc, getPointerRay } from '@packages-diagram-loads/canvas/viewportMath';
import type { GridAxis } from '@packages-diagram-loads/canvas/primitives/Grid3D.types';
import type { FbdPoint } from '@packages-diagram-loads/store/fbdStore.types';
import type { AbstractDragStrategyProps, DragStrategy, DragTarget } from './AbstractDragStrategy.types';

const _point: FbdPoint = { x: 0, y: 0, z: 0 };

/**
 * The part every drag shares: the pointer ray, and the write rule. A move always writes start + delta with
 * setJointPosition, never "current + step", so there is no drift. Only the axes the drag moves along are snapped:
 * a joint snaps its absolute coordinate, a bar snaps the delta, so both ends keep their offset. The others keep
 * their start value exactly. A subclass says how the delta follows the pointer.
 */
export abstract class AbstractDragStrategy implements DragStrategy {
	protected _props: AbstractDragStrategyProps;
	protected _target: DragTarget | null = null;
	protected _delta = new Vector3();
	private _ndc = new Vector2();
	private _ray = new Ray();

	constructor(props: AbstractDragStrategyProps) {
		this._props = props;
	}

	begin(target: DragTarget, pressX: number, pressY: number, nowX: number, nowY: number): void {
		this._target = target;
		this._onBegin(target, pressX, pressY, nowX, nowY);
	}

	move(clientX: number, clientY: number): void {
		if (this._target && this._computeDelta(clientX, clientY, this._delta)) {
			this._write(this._delta);
		}
	}

	cancel(): void {
		const target = this._target;
		if (!target) {
			return;
		}
		for (const [id, start] of target.startPositions) {
			this._props.actions.setJointPosition(id, start);
		}
		this._finish();
	}

	end(): void {
		this._finish();
	}

	/** where the drag begins: picks the axis or the plane */
	protected abstract _onBegin(target: DragTarget, pressX: number, pressY: number, nowX: number, nowY: number): void;

	/** writes the world delta of the pointer at (clientX, clientY) to `out`; false to ignore this move */
	protected abstract _computeDelta(clientX: number, clientY: number, out: Vector3): boolean;

	/** the axes this drag moves along (and snaps) */
	protected abstract _movingAxes(): readonly GridAxis[];

	/** a subclass clears what it showed */
	protected _onFinish(): void {}

	/** the pointer ray through the client px, or null when the canvas has no size. Valid until the next call */
	protected _rayAt(clientX: number, clientY: number): Ray | null {
		const ndc = clientToNdc(this._props.canvas.getBoundingClientRect(), clientX, clientY, this._ndc);
		if (!ndc) {
			return null;
		}
		const camera = this._props.getCamera();
		camera.updateMatrixWorld();
		return getPointerRay(camera, ndc, this._ray);
	}

	private _write(delta: Vector3): void {
		const target = this._target!;
		const step = this._props.getSnapStep();
		const axes = this._movingAxes();
		const isBar = target.ref.kind === 'bar';
		for (const id of target.jointIds) {
			const start = target.startPositions.get(id);
			if (!start) {
				continue;
			}
			_point.x = start.x;
			_point.y = start.y;
			_point.z = start.z;
			for (const axis of axes) {
				_point[axis] = isBar ? snapValue(start[axis] + snapValue(delta[axis], step), null) : snapValue(start[axis] + delta[axis], step);
			}
			this._props.actions.setJointPosition(id, _point);
		}
	}

	private _finish(): void {
		this._target = null;
		this._onFinish();
	}
}
