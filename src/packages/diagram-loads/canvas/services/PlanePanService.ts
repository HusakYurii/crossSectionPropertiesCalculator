import { Ray, Vector2, Vector3 } from 'three';
import type { Service } from '@/shared/types/service';
import type { GridAxis } from '../primitives/Grid3D.types';
import { clientToNdc, getCssPxPerUnitAt, getPointerRay, intersectAxisPlane } from '../viewportMath';
import type { ViewCamera } from '../viewportMath.types';

type PlanePanServiceProps = {
	/** the canvas: the drags are measured against it */
	domElement: HTMLElement;
	getCamera: () => ViewCamera;
	/** the orbit target, moved with the camera */
	target: Vector3;
	/** read on every move: false while the camera turns by itself, so a drag does not fight the turn */
	isEnabled: () => boolean;
	/** the mouse button that pans (MouseEvent.button); default 2, the right one */
	button?: number;
};

/** past this many times the target's distance, a hit on the plane is too far off to drag by (the view grazes the plane) */
const MAX_HIT_FACTOR = 10;

const _hit = new Vector3();
const _delta = new Vector3();
const _right = new Vector3();
const _up = new Vector3();

/**
 * Pan by dragging the plane itself, like a map: the point of the plane (the floor in the free view) under the cursor
 * stays under it. The camera and the target only move parallel to the plane, so the target stays at its height, the
 * camera at its distance, and the scale the view shows (the scale bar, the grid spacing) does not change while
 * panning. Screen-space panning instead moves the target off the floor, and the scale, measured where the view
 * meets the floor, changes as if the view had zoomed.
 *
 * Where the cursor is off the plane (above the horizon) or the plane is too slanted to drag by, the camera moves
 * parallel to the plane by the scale at the target, and the next point of the plane under the cursor is taken up again.
 */
export class PlanePanService implements Service {
	private _props: PlanePanServiceProps;
	private _axis: GridAxis | null = null;
	private _active = false;
	private _drag: { pointerId: number; anchor: Vector3 | null; lastX: number; lastY: number } | null = null;
	private _ndc = new Vector2();
	private _ray = new Ray();

	constructor(props: PlanePanServiceProps) {
		this._props = props;
	}

	/** the axis of the plane dragged by (the plane through the origin perpendicular to it), or null: no panning here */
	get axis(): GridAxis | null {
		return this._axis;
	}

	set axis(axis: GridAxis | null) {
		this._axis = axis;
		if (axis === null) {
			this._endDrag();
		}
	}

	get isDragging(): boolean {
		return this._drag !== null;
	}

	initialize(): void {
		if (this._active || !this._props.domElement) {
			return;
		}
		this._active = true;
		this._props.domElement.addEventListener('pointerdown', this._handleDown);
		this._props.domElement.addEventListener('contextmenu', this._handleContextMenu);
	}

	deactivate(): void {
		if (!this._active) {
			return;
		}
		this._active = false;
		this._endDrag();
		this._props.domElement.removeEventListener('pointerdown', this._handleDown);
		this._props.domElement.removeEventListener('contextmenu', this._handleContextMenu);
	}

	dispose(): void {
		this.deactivate();
	}

	private _handleDown = (event: PointerEvent): void => {
		if (this._axis === null || this._drag || event.button !== (this._props.button ?? 2) || !this._props.isEnabled()) {
			return;
		}
		const { domElement } = this._props;
		this._drag = { pointerId: event.pointerId, anchor: null, lastX: event.clientX, lastY: event.clientY };
		this._drag.anchor = this._pick(event.clientX, event.clientY)?.clone() ?? null;
		domElement.setPointerCapture?.(event.pointerId);
		domElement.addEventListener('pointermove', this._handleMove);
		domElement.addEventListener('pointerup', this._handleUp);
		domElement.addEventListener('pointercancel', this._handleUp);
		// a browser gesture can take the pointer away without a pointerup
		domElement.addEventListener('lostpointercapture', this._handleUp);
	};

	private _handleMove = (event: PointerEvent): void => {
		const drag = this._drag;
		if (!drag || event.pointerId !== drag.pointerId) {
			return;
		}
		const dx = event.clientX - drag.lastX;
		const dy = event.clientY - drag.lastY;
		drag.lastX = event.clientX;
		drag.lastY = event.clientY;
		if (!this._props.isEnabled()) {
			// the camera turns by itself: nothing moves, and the drag takes up a new point when it can move again
			drag.anchor = null;
			return;
		}

		const hit = this._pick(event.clientX, event.clientY);
		if (drag.anchor && hit) {
			// moving the camera by anchor - hit, parallel to the plane, brings the anchor back under the cursor
			this._translate(_delta.subVectors(drag.anchor, hit));
		} else if (hit) {
			drag.anchor = hit.clone();
		} else {
			drag.anchor = null;
			this._panByScreen(dx, dy);
		}
	};

	private _handleUp = (event: PointerEvent): void => {
		if (this._drag && event.pointerId === this._drag.pointerId) {
			this._endDrag();
		}
	};

	// the right button pans here: no context menu, also while a view turn has the controls (which suppress it) off
	private _handleContextMenu = (event: Event): void => {
		if (this._axis !== null) {
			event.preventDefault();
		}
	};

	private _endDrag(): void {
		const drag = this._drag;
		if (!drag) {
			return;
		}
		this._drag = null;
		const { domElement } = this._props;
		domElement.removeEventListener('pointermove', this._handleMove);
		domElement.removeEventListener('pointerup', this._handleUp);
		domElement.removeEventListener('pointercancel', this._handleUp);
		domElement.removeEventListener('lostpointercapture', this._handleUp);
		domElement.releasePointerCapture?.(drag.pointerId);
	}

	/** the point of the plane under the client px, or null when there is none close enough to drag by */
	private _pick(clientX: number, clientY: number): Vector3 | null {
		const axis = this._axis;
		const ndc = clientToNdc(this._props.domElement.getBoundingClientRect(), clientX, clientY, this._ndc);
		if (axis === null || !ndc) {
			return null;
		}
		const camera = this._props.getCamera();
		camera.updateMatrixWorld();
		getPointerRay(camera, ndc, this._ray);
		const hit = intersectAxisPlane(this._ray, axis, 0, _hit);
		const reach = MAX_HIT_FACTOR * camera.position.distanceTo(this._props.target);
		return hit && hit.distanceTo(camera.position) <= reach ? hit : null;
	}

	/** off the plane: the camera moves parallel to it, by the scale at the target, the way the cursor went on screen */
	private _panByScreen(dx: number, dy: number): void {
		const axis = this._axis!;
		const camera = this._props.getCamera();
		const { height } = this._props.domElement.getBoundingClientRect();
		const scale = getCssPxPerUnitAt(camera, this._props.target, height);
		if (!(scale > 0)) {
			return;
		}
		// the screen right and up, laid onto the plane
		_right.setFromMatrixColumn(camera.matrixWorld, 0).setComponent(axisIndex(axis), 0);
		_up.setFromMatrixColumn(camera.matrixWorld, 1).setComponent(axisIndex(axis), 0);
		if (_up.lengthSq() < 1e-12) {
			// looking along the plane's normal: the screen up already lies in it
			_up.setFromMatrixColumn(camera.matrixWorld, 2).negate().setComponent(axisIndex(axis), 0);
		}
		if (_right.lengthSq() < 1e-12 || _up.lengthSq() < 1e-12) {
			return;
		}
		_right.normalize();
		_up.normalize();
		// the world follows the cursor: the camera goes the other way
		this._translate(_delta.copy(_right).multiplyScalar(-dx / scale).addScaledVector(_up, dy / scale));
	}

	private _translate(delta: Vector3): void {
		const axis = this._axis!;
		// exactly parallel to the plane: the height of the target and of the camera never drift
		delta[axis] = 0;
		const camera = this._props.getCamera();
		this._props.target.add(delta);
		camera.position.add(delta);
		camera.updateMatrixWorld();
	}
}

function axisIndex(axis: GridAxis): number {
	return axis === 'x' ? 0 : axis === 'y' ? 1 : 2;
}
