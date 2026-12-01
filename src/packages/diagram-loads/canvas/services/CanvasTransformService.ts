import { MathUtils, Vector2, Vector3, type PerspectiveCamera, type WebGLRenderer } from 'three';
import type { Service } from '@/shared/types/service';
import type { OnUpdate, Unsubscribe } from '../core/ThreeScene.types';
import { GRID, WORLD_UNIT } from '../constants/canvasInteraction';
import type { CanvasTransformState, GridSpacing, ViewChangeCallback } from './CanvasTransformService.types';

type CanvasTransformServiceProps = {
	camera: PerspectiveCamera;
	renderer: WebGLRenderer;
	/** the point the camera looks at (the orbit target): the scale is measured where the view through it meets the floor */
	getTarget: () => Vector3;
	onUpdate: OnUpdate;
};

const _forward = new Vector3();
const _toPoint = new Vector3();

/**
 * CSS px per world unit at `point`, for a perspective camera: how big a world unit at that depth, lying parallel to the
 * screen, appears on screen. The 3D counterpart of the 2D canvas zoom. `viewportHeight` is the CSS height of the canvas.
 * Measured by the depth along the view direction, not the straight distance: a point off the screen center is no
 * bigger on screen than one at its depth in the middle. NaN for a point on or behind the camera plane.
 */
export function getCssPxPerUnitAt(camera: PerspectiveCamera, point: Vector3, viewportHeight: number): number {
	// getWorldDirection updates the world matrix first, so it sees where the orbit controls just turned the camera
	const depth = camera.getWorldDirection(_forward).dot(_toPoint.subVectors(point, camera.position));
	if (!(depth > 0)) {
		return NaN;
	}
	// the world height the view shows at the point's depth
	const visibleHeight = (2 * depth * Math.tan(MathUtils.degToRad(camera.fov) / 2)) / camera.zoom;
	return viewportHeight / visibleHeight;
}

/**
 * past this many times the target's distance, a floor hit is too far off to measure the scale at (the view grazes
 * the floor), and the target itself is used
 */
const MAX_FLOOR_HIT_FACTOR = 10;

/**
 * Where the scale is measured: the point where the view ray through `target` meets the floor (y = 0), so the scale bar
 * and the grid spacing describe the floor in the middle of the screen even when the target was panned off the floor.
 * Falls back to the target when the ray does not reach the floor (it runs parallel to it, away from it, or meets it
 * too far off). Writes into `out`.
 */
export function getScalePoint(cameraPosition: Vector3, target: Vector3, out: Vector3): Vector3 {
	const dirY = target.y - cameraPosition.y;
	// the fraction of the camera-to-target vector at which the ray crosses y = 0: 1 when the target is on the floor
	const t = -cameraPosition.y / dirY;
	if (!Number.isFinite(t) || t <= 0 || t > MAX_FLOOR_HIT_FACTOR) {
		return out.copy(target);
	}
	out.subVectors(target, cameraPosition).multiplyScalar(t).add(cameraPosition);
	// exactly on the floor, whatever the rounding
	out.y = 0;
	return out;
}

/**
 * Grid spacing that follows the zoom: the smallest value of the 1-2-5 ladder (0.01, 0.02, 0.05, 0.1 ... 1, 2, 5, 10 ...,
 * never below GRID.MIN_STEP) whose cells are still at least GRID.MIN_CELL_PX CSS px wide.
 * Major lines stay on round numbers: a step that starts with 2 gets one every 5 lines, the others every 10.
 * The same ladder as the cs-calculator grid, see its gridSpacing.ts.
 */
export function getGridSpacing(cssPxPerUnit: number): GridSpacing {
	if (!Number.isFinite(cssPxPerUnit) || cssPxPerUnit <= 0) {
		return { step: GRID.MIN_STEP, majorEvery: 10 };
	}

	// a hair of tolerance, so a cell that is exactly GRID.MIN_CELL_PX wide does not flicker to the next step
	const minCellPx = GRID.MIN_CELL_PX * (1 - 1e-6);

	// powers of ten are built by repeated multiplication from GRID.MIN_STEP (0.01 -> 0.1 -> 1 -> 10 ...), which lands on the
	// nearest double of each, so the labels read 0.05 m, 0.1 m (Math.pow(10, n) may not land there)
	// the loop ends because the cell width grows with every decade; the cap only guards against a runaway
	let decade: number = GRID.MIN_STEP;
	for (let i = 0; i < 400; i++) {
		for (const mantissa of GRID.STEP_MANTISSAS) {
			const step = mantissa * decade;
			if (step * cssPxPerUnit >= minCellPx) {
				return { step, majorEvery: mantissa === 2 ? 5 : 10 };
			}
		}
		const next = decade * 10;
		if (!Number.isFinite(next)) {
			break;
		}
		decade = next;
	}

	return { step: decade, majorEvery: 10 };
}

/**
 * Knows what the 3D view shows on screen: the scale (CSS px per world unit where the view meets the floor, see
 * getScalePoint), the grid spacing that
 * follows it, and the unit. It measures once per frame, after the orbit controls moved the camera, and tells its
 * listeners, so the grid, the scale bar and anything else that follows the zoom read the same numbers.
 * Add it to the scene after the orbit controls, so it sees this frame's camera.
 * The input itself (rotate, pan, zoom) is the OrbitControlsService's.
 */
export class CanvasTransformService implements Service {
	private _camera: PerspectiveCamera;
	private _renderer: WebGLRenderer;
	private _getTarget: () => Vector3;
	private _onUpdate: OnUpdate;
	private _unsubscribeUpdate: Unsubscribe | null = null;
	private _listeners = new Set<ViewChangeCallback>();
	private _viewportSize = new Vector2();
	private _scalePoint = new Vector3();
	private _state: CanvasTransformState = {
		isValid: false,
		unit: WORLD_UNIT,
		cssPxPerUnit: NaN,
		gridStep: GRID.MIN_STEP,
		gridMajorEvery: 10,
		gridStepPx: NaN,
		viewportWidth: 0,
		viewportHeight: 0,
		pixelRatio: 1,
	};

	constructor(props: CanvasTransformServiceProps) {
		this._camera = props.camera;
		this._renderer = props.renderer;
		this._getTarget = props.getTarget;
		this._onUpdate = props.onUpdate;
	}

	/** the current scale, grid spacing and units */
	get state(): Readonly<CanvasTransformState> {
		return this._state;
	}

	/** the world point the scale was last measured at (see getScalePoint) */
	get scalePoint(): Readonly<Vector3> {
		return this._scalePoint;
	}

	initialize(): void {
		if (this._unsubscribeUpdate) {
			return;
		}
		this._unsubscribeUpdate = this._onUpdate(this._measure);
	}

	deactivate(): void {
		this._unsubscribeUpdate?.();
		this._unsubscribeUpdate = null;
	}

	/** calls back on every frame, after the scale was measured; also right away with the current state */
	onViewChange(callback: ViewChangeCallback): Unsubscribe {
		this._listeners.add(callback);
		callback(this._state);
		return () => this._listeners.delete(callback);
	}

	/** CSS px per world unit at any point of the world, for objects that keep their size on screen away from the target */
	getCssPxPerUnitAt(point: Vector3): number {
		return getCssPxPerUnitAt(this._camera, point, this._state.viewportHeight);
	}

	private _measure = (): void => {
		// the CSS size the renderer was given, not rounded like clientWidth/clientHeight
		const { x: width, y: height } = this._renderer.getSize(this._viewportSize);
		const scalePoint = getScalePoint(this._camera.position, this._getTarget(), this._scalePoint);
		const cssPxPerUnit = getCssPxPerUnitAt(this._camera, scalePoint, height);
		const state = this._state;

		state.viewportWidth = width;
		state.viewportHeight = height;
		state.pixelRatio = this._renderer.getPixelRatio();
		state.isValid = Number.isFinite(cssPxPerUnit) && cssPxPerUnit > 0;
		if (state.isValid) {
			const { step, majorEvery } = getGridSpacing(cssPxPerUnit);
			state.cssPxPerUnit = cssPxPerUnit;
			state.gridStep = step;
			state.gridMajorEvery = majorEvery;
			state.gridStepPx = step * cssPxPerUnit;
		}

		this._listeners.forEach((callback) => callback(state));
	};
}
